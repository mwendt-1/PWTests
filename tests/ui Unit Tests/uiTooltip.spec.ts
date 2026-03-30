import {test, expect} from '@playwright/test'


// Use F8 to freeze the screen to inspect the elements and their properties for windows
// Use / to inspect the elements and their properties for mac


test.beforeEach(async({page}) =>{
    await page.goto('http://localhost:4200/')
})

test.describe('Modal & Overlays', () => {
    test.beforeEach(async({page}) =>{
        await page.getByText ('Modal & Overlays').click()
        await page.getByText ('Tooltip').click()
    })

    test('Tooltips', async({page}) =>{
        const toolTipCard = page.locator('nb-card',{hasText:'Tooltip Placement'})
        await toolTipCard.getByRole('button', {name:'Top'}).hover()
    
        page.getByRole('tooltip')// when the tooltip has a role of tooltip
        const tooltip = await page.locator('nb-tooltip').textContent() // when the tooltip is a custom element
        expect(tooltip).toEqual('This is a tooltip')
    
    
    })

    
})