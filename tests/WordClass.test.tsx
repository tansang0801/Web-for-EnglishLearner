// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { WordClass } from '../src/WordClass.tsx'

afterEach(cleanup)

test.each([
  ['danh từ', '(n)'], ['động từ', '(v)'], ['tính từ', '(a)'], ['trạng từ', '(adv)'], ['giới từ', '(prep)'], ['thán từ', '(int)'],
  ['cụm danh từ', '(n phr)'], ['danh từ số nhiều', '(n pl)'], ['động từ, danh từ', '(v, n)'],
  // Người học tự gõ: không phân biệt hoa thường, chữ lạ giữ nguyên, không lồng ngoặc.
  ['Danh từ', '(n)'], ['(v)', '(v)'], ['idiom', '(idiom)'],
])('loại từ "%s" hiện "%s", trình đọc màn hình đọc tên đầy đủ', (value, shown) => {
  const { container } = render(<WordClass value={value} />)
  expect(container.querySelector('[aria-hidden]')!.textContent).toBe(shown)
  expect(container.querySelector('.hidden')!.textContent).toBe(value)
})

test('không có loại từ thì không hiện gì', () => {
  expect(render(<WordClass value="" />).container.textContent).toBe('')
})
