import { expect, test } from 'vitest'
import { plantStage } from '../src/Plant.tsx'

test('cây lớn theo tổng độ thuộc, đúng ở từng mốc', () => {
  expect(plantStage([0, 0, 0, 0, 0])).toBe(0)
  expect(plantStage([1, 0, 0, 0, 0])).toBe(1)
  expect(plantStage([49, 0, 0, 0, 0])).toBe(1)
  expect(plantStage([50, 0, 0, 0, 0])).toBe(2)
  expect(plantStage([0, 0, 0, 25, 0])).toBe(3)
  expect(plantStage([0, 0, 0, 0, 35])).toBe(4)
  expect(plantStage([0, 0, 0, 0, 50])).toBe(5)
  expect(plantStage([0, 0, 0, 0, 900])).toBe(5)
})

test('thêm thẻ mới không làm cây nhỏ lại', () => {
  expect(plantStage([500, 0, 0, 0, 50])).toBeGreaterThanOrEqual(plantStage([0, 0, 0, 0, 50]))
})
