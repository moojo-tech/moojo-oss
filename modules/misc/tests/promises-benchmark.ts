import { promises } from '../src/promises.js'

async function main() {
  const plans: [string, number[], (size: number) => Promise<Partial<Record<string, number>>>][] = []
  const benchmark = (
    text: string,
    sizes: number[],
    workToDo: (size: number) => Promise<Partial<Record<string, number>>>,
  ) => {
    plans.push([text, sizes, workToDo])
  }

  const makePromises = () => async (size: number) => {
    const items = Array.from({ length: size }, (_, i) => i)

    let firstTaskStartTime: number | undefined
    const startTime = performance.now()

    await promises(items)
      .map(async (item, index) => {
        if (index === 0 && firstTaskStartTime === undefined) {
          firstTaskStartTime = performance.now()
        }
        // Simulate minimal work
        return item
      })
      .reify(8)

    const endTime = performance.now()
    const timeToFirstTask = firstTaskStartTime! - startTime
    const totalTime = endTime - startTime

    return {
      timeToFirstTask,
      timePerTask: totalTime / size,
      totalTime,
    }
  }

  benchmark('promises', [100, 1_000, 10_000, 100_000, 200_000, 500_000, 1_000_000, 2_000_000], makePromises())

  benchmark('timeToFirstTask', [100_000], async size => {
    // Baseline: what would happen if we started processing immediately?
    const items = Array.from({ length: size }, (_, i) => i)

    let firstTaskStartTime: number | undefined
    const startTime = performance.now()

    // Direct Promise.all approach for comparison
    await Promise.all(
      items.slice(0, 16).map(async (item, index) => {
        if (index === 0 && firstTaskStartTime === undefined) {
          firstTaskStartTime = performance.now()
        }
        return item
      }),
    )

    const timeToFirstTask = firstTaskStartTime! - startTime
    return { baselineTimeToFirstTask: timeToFirstTask }
  })

  for (let i = 0; i >= 0; --i) {
    for (const [title, sizes, workToDo] of plans) {
      const acc: Partial<Record<string, number>>[] = []
      for (const size of sizes) {
        const out = { size, ...(await workToDo(size)) }
        acc.push(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.floor((v ?? NaN) * 1000) / 1000])))
      }

      if (i === 0) {
        console.group(title) // eslint-disable-line no-console
        console.table(acc) // eslint-disable-line no-console
        console.groupEnd() // eslint-disable-line no-console
      }
    }
  }
}

main()
