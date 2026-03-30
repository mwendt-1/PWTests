import {test, expect} from '@playwright/test'

test.beforeEach(async({page}) =>{
    await page.goto('http://localhost:4200/')
})

test.describe('Form Layouts Page', () => {
    test.beforeEach(async({page}) =>{
        await page.getByText ('Forms').click()
        await page.getByText ('Form Layout').click()
    })

    test('input fields', async({page}) =>{
        const usingTheGridEmailInput = page.locator('nb-card',{hasText:'Using the Grid'}).getByRole('textbox', {name:'Email'})

        await usingTheGridEmailInput.fill('test@test.com')

        //generic assertion
        const usingTheGridEmailInputValue = await usingTheGridEmailInput.inputValue()
        expect(usingTheGridEmailInputValue).toEqual('test@test.com')

        //locator assertion
        await expect(usingTheGridEmailInput).toHaveValue('test@test.com')
    })

})