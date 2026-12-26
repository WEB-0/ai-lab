import { lazy, type ComponentType } from 'react'

export type LabProps = {
  algorithmId: number
  params: string
  onChange: (params: string) => void
  notify: (message: string) => void
}
type Lab = {
  slug: string
  ids: number[]
  mode: '직접 계산' | '원리 모형' | '기록 재생'
  component: ComponentType<LabProps>
}

const lesson = lazy(() => import('./atlas/Atlas'))
const specialized = new Set([15, 19, 25, 35, 69])
const direct = new Set([
  1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 20, 21, 22, 23, 24, 26, 27, 28, 31, 32, 33, 34,
  36, 37, 38, 39, 40, 41, 42, 43, 44, 47, 48, 49, 50, 51, 52, 53, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64,
  66, 67, 68, 70, 71, 72, 73, 74, 75, 76, 77, 78, 81, 83, 84, 85, 89, 90, 93, 95, 101, 102, 104, 106, 108,
  118, 119, 121, 125, 126, 127, 128, 130, 131, 132, 133, 138, 144, 157, 159, 160, 162, 168, 169, 170, 172,
  173, 174, 175,
])
// Register a new lab here. Several catalogue entries can point to one lazy module.
export const labs: Lab[] = [
  { slug: 'tree', ids: [25], mode: '직접 계산', component: lazy(() => import('./tree/TreeLab')) },
  {
    slug: 'linear',
    ids: [15],
    mode: '직접 계산',
    component: lazy(() => import('./linear/Linear')),
  },
  {
    slug: 'descent',
    ids: [69],
    mode: '직접 계산',
    component: lazy(() => import('./descent/Descent')),
  },
  {
    slug: 'knn',
    ids: [19],
    mode: '직접 계산',
    component: lazy(() => import('./knn/KnnLab')),
  },
  { slug: 'kmeans', ids: [35], mode: '직접 계산', component: lazy(() => import('./atlas/KMeans')) },
  ...Array.from({ length: 175 }, (_, i) => i + 1)
    .filter((id) => !specialized.has(id))
    .map(
      (id): Lab => ({
        slug: String(id).padStart(3, '0'),
        ids: [id],
        mode: direct.has(id) ? '직접 계산' : '원리 모형',
        component: lesson,
      }),
    ),
].sort((a, b) => a.ids[0] - b.ids[0]) as Lab[]
export const findLab = (id: number) => labs.find((l) => l.ids.includes(id))
export const labUrl = (id: number, params = '') => {
  const lab = findLab(id)
  if (!lab) return '#/catalog/' + id
  return '#/lab/' + lab.slug + (lab.ids.length > 1 ? '/' + id : '') + (params ? '?' + params : '')
}
