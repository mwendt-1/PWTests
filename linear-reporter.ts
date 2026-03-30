import type { Reporter, TestCase, TestResult, FullResult } from '@playwright/test/reporter';
import { LinearClient } from '@linear/sdk';
import { execSync } from 'child_process';
import * as os from 'os';
import * as fs from 'fs';
import * as path from 'path';

interface BrowserResult {
  browser: string;
  status: string;
  error: string;
  duration: number;
  retries: number;
  screenshots: string[];
  traces: string[];
}

interface FailedTest {
  title: string;
  file: string;
  line: number;
  browsers: BrowserResult[];
}

interface PassedTest {
  title: string;
  browsers: { browser: string; duration: number }[];
}

function stripAnsi(str: string): string {
  return str.replace(/\x1B\[[0-9;]*[A-Za-z]/g, '');
}

function gitInfo(): { branch: string; commit: string; message: string } {
  try {
    const branch = execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim();
    const commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
    const message = execSync('git log -1 --format=%s', { encoding: 'utf8' }).trim();
    return { branch, commit, message };
  } catch {
    return { branch: 'unknown', commit: 'unknown', message: 'unknown' };
  }
}

function playwrightVersion(): string {
  try {
    const pkgPath = path.resolve(__dirname, 'node_modules/@playwright/test/package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return pkg.version ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

class LinearReporter implements Reporter {
  private client: LinearClient | null = null;
  private teamId: string | null = null;
  private assigneeId: string | null = null;
  private testFailLabelId: string | null = null;
  private failedTests = new Map<string, FailedTest>();
  private passedTests = new Map<string, PassedTest>();
  private runStartTime: Date = new Date();
  private passed = 0;
  private failed = 0;
  private skipped = 0;

  async onBegin() {
    this.runStartTime = new Date();

    const apiKey = process.env.LINEAR_API_KEY;
    if (!apiKey) {
      console.warn('[LinearReporter] LINEAR_API_KEY is not set — skipping Linear integration.');
      return;
    }

    this.client = new LinearClient({ apiKey });

    const teams = await this.client.teams();
    if (teams.nodes.length === 0) {
      console.warn('[LinearReporter] No teams found in Linear workspace.');
      return;
    }

    const keyOrId = process.env.LINEAR_TEAM_ID;
    const team = keyOrId
      ? teams.nodes.find(t => t.key === keyOrId || t.id === keyOrId) ?? teams.nodes[0]
      : teams.nodes[0];

    this.teamId = team.id;
    console.log(`[LinearReporter] Using Linear team: ${team.name} (${team.key})`);

    // Fetch the current authenticated user to use as assignee
    const viewer = await this.client.viewer;
    this.assigneeId = viewer.id;
    console.log(`[LinearReporter] Assignee set to: ${viewer.name} (${viewer.email})`);

    // Find or create the "TestFail" label for this team
    const labels = await this.client.issueLabels({ filter: { name: { eq: 'TestFail' }, team: { id: { eq: this.teamId } } } });
    if (labels.nodes.length > 0) {
      this.testFailLabelId = labels.nodes[0].id;
      console.log(`[LinearReporter] Found existing "TestFail" label.`);
    } else {
      const created = await this.client.createIssueLabel({ name: 'TestFail', teamId: this.teamId, color: '#e11d48' });
      const label = await created.issueLabel;
      if (label) {
        this.testFailLabelId = label.id;
        console.log(`[LinearReporter] Created "TestFail" label.`);
      }
    }
  }

  onTestEnd(test: TestCase, result: TestResult) {
    if (result.status === 'skipped') { this.skipped++; return; }

    const key = `${test.location.file}::${test.title}`;
    const browser = test.parent?.project()?.name ?? 'unknown';

    if (result.status === 'passed') {
      this.passed++;
      if (!this.client || !this.teamId) return;
      if (!this.passedTests.has(key)) {
        this.passedTests.set(key, { title: test.title, browsers: [] });
      }
      this.passedTests.get(key)!.browsers.push({ browser, duration: result.duration });
      return;
    }

    this.failed++;
    if (!this.client || !this.teamId) return;

    const error = stripAnsi(result.errors.map(e => e.message ?? String(e)).join('\n\n'));
    const screenshots = result.attachments.filter(a => a.name === 'screenshot' && a.path).map(a => a.path!);
    const traces = result.attachments.filter(a => a.name === 'trace' && a.path).map(a => a.path!);

    if (!this.failedTests.has(key)) {
      this.failedTests.set(key, { title: test.title, file: test.location.file, line: test.location.line, browsers: [] });
    }

    this.failedTests.get(key)!.browsers.push({ browser, status: result.status, error, duration: result.duration, retries: result.retry, screenshots, traces });
  }

  async onEnd(_result: FullResult) {
    if (!this.client || !this.teamId) return;

    const runEndTime = new Date();
    const git = gitInfo();
    const totalDuration = ((runEndTime.getTime() - this.runStartTime.getTime()) / 1000).toFixed(1);

    const envSection = [
      '### Environment',
      '| Property | Value |',
      '|----------|-------|',
      `| Date | ${this.runStartTime.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })} |`,
      `| Time | ${this.runStartTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' })} |`,
      `| Node.js | ${process.version} |`,
      `| Playwright | v${playwrightVersion()} |`,
      `| OS | ${os.type()} ${os.release()} |`,
      `| Git Branch | \`${git.branch}\` |`,
      `| Commit | \`${git.commit}\` — ${git.message} |`,
    ].join('\n');

    const summarySection = [
      '### Run Summary',
      '| Result | Count |',
      '|--------|-------|',
      `| Passed | ${this.passed} |`,
      `| Failed | ${this.failed} |`,
      `| Skipped | ${this.skipped} |`,
      `| Total Duration | ${totalDuration}s |`,
    ].join('\n');

    // Create issues for failed tests
    if (this.failedTests.size > 0) {
      for (const [, test] of this.failedTests) {
        const browserTable = [
          '### Browser Results',
          '| Browser | Status | Duration | Retries |',
          '|---------|--------|----------|---------|',
          ...test.browsers.map(b => `| ${b.browser} | ${b.status} | ${b.duration}ms | ${b.retries} |`),
        ].join('\n');

        const artifacts: string[] = test.browsers.reduce((acc: string[], b: BrowserResult) => {
          if (b.screenshots.length) acc.push(`**${b.browser} screenshots:** ${b.screenshots.join(', ')}`);
          if (b.traces.length) acc.push(`**${b.browser} traces:** ${b.traces.join(', ')}`);
          return acc;
        }, []);

        const artifactsSection = artifacts.length ? ['### Artifacts', ...artifacts].join('\n') : '';

        const errorsSection = [
          '### Errors',
          ...test.browsers.map(b => `**${b.browser}:**\n\`\`\`\n${b.error}\n\`\`\``),
        ].join('\n\n');

        const description = [
          `**File:** \`${test.file}\``,
          `**Line:** ${test.line}`,
          '',
          envSection,
          '',
          summarySection,
          '',
          browserTable,
          '',
          artifactsSection,
          errorsSection,
        ].filter(Boolean).join('\n');

        try {
          const issue = await this.client.createIssue({
            teamId: this.teamId,
            title: `Test failed: ${test.title}`,
            description,
            ...(this.assigneeId && { assigneeId: this.assigneeId }),
            ...(this.testFailLabelId && { labelIds: [this.testFailLabelId] }),
          });
          const issueData = await issue.issue;
          console.log(`[LinearReporter] Created issue: ${issueData?.identifier} — ${issueData?.url}`);
        } catch (err) {
          console.error('[LinearReporter] Failed to create Linear issue:', err);
        }
      }
    }

    // Close issues for passing tests that previously failed
    if (this.passedTests.size > 0) {
      // Fetch the "Done" workflow state for the team
      const states = await this.client.workflowStates({ filter: { team: { id: { eq: this.teamId } }, type: { eq: 'completed' } } });
      const doneState = states.nodes[0];

      if (!doneState) {
        console.warn('[LinearReporter] No completed workflow state found — cannot auto-close issues.');
        return;
      }

      for (const [, test] of this.passedTests) {
        const issueTitle = `Test failed: ${test.title}`;

        // Search for an open issue matching this test
        const matches = await this.client.issues({
          filter: {
            title: { eq: issueTitle },
            team: { id: { eq: this.teamId } },
            state: { type: { neq: 'completed' } },
          },
        });

        if (matches.nodes.length === 0) continue;

        const issue = matches.nodes[0];

        const browserTable = [
          '| Browser | Duration |',
          '|---------|----------|',
          ...test.browsers.map(b => `| ${b.browser} | ${b.duration}ms |`),
        ].join('\n');

        const comment = [
          '## Test Passing',
          `This test is now passing. Issue auto-closed.`,
          '',
          envSection,
          '',
          summarySection,
          '',
          '### Browser Results',
          browserTable,
        ].join('\n');

        try {
          await this.client.createComment({ issueId: issue.id, body: comment });
          await this.client.updateIssue(issue.id, { stateId: doneState.id });
          console.log(`[LinearReporter] Closed issue: ${issue.identifier} — ${test.title}`);
        } catch (err) {
          console.error(`[LinearReporter] Failed to close issue ${issue.identifier}:`, err);
        }
      }
    }
  }
}

export default LinearReporter;
