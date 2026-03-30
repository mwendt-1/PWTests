import {test} from '@playwright/test'


test.beforeEach(async({page}) =>{
    await page.goto('http://localhost:4200/')
    await page.getByText ('Forms').click()
    await page.getByText ('Form Layout').click()
})

test('Locate by syntax rules', async({page}) =>{
    
// by Tag name
void page.locator('input')

// by ID
void page.locator('#inputEmail1')

// by Class value
void page.locator('.shape-rectangle')

// by Attribute
void page.locator('[placeholder="Email"]')

// by Class Value
void page.locator('[class="input-full-width size-medium status-basic shape-rectangle nb-transition"]')

// combine different selectors
void page.locator('input[placeholder="Email"]')



})