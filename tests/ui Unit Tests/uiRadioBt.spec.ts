import {test, expect} from '@playwright/test'

test.beforeEach(async({page}) =>{
    await page.goto('http://localhost:4200/')
})

test.describe('Form Layouts Page', () => {
    test.beforeEach(async({page}) =>{
        await page.getByText ('Forms').click()
        await page.getByText ('Form Layout').click()
    })

    test('Radio Buttons', async({page}) =>{
        const usingTheGridOption1 = page.locator('nb-card',{hasText:'Using the Grid'})

        await usingTheGridOption1.getByLabel('Option 1').check({force:true})
        const radioStatus= await usingTheGridOption1.getByLabel('Option 1').isChecked()
        expect(radioStatus).toBeTruthy()
        await expect(usingTheGridOption1.getByLabel('Option 1')).toBeChecked()

        await usingTheGridOption1.getByLabel('Option 2').check({force:true})
        expect(await usingTheGridOption1.getByRole('radio', {name:'Option 1'}).isChecked()).toBeFalsy()
        expect(await usingTheGridOption1.getByRole('radio', {name:'Option 2'}).isChecked()).toBeTruthy()
    
    })
})