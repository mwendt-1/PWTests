import {test, expect} from '@playwright/test'

test.beforeEach(async({page}) =>{
    await page.goto('http://localhost:4200/')
})

//1 Get the row by any test in this row 
test.describe('Web Tables', () => {
    test.beforeEach(async({page}) =>{
        await page.getByText ('Tables & Data').click()
        await page.getByText ('Smart Table').click()
    })

    test('Edit Age for a user', async ({page}) => {
     
        const targetRow = page.getByRole('row', {name:"twitter@outlook.com"})
        await targetRow.locator('.nb-edit').click()
        await page.locator('input-editor').getByPlaceholder('Age').clear()
        await page.locator('input-editor').getByPlaceholder('Age').fill('35')
        await page.locator('.nb-checkmark').click()

    })
})

    

   
    