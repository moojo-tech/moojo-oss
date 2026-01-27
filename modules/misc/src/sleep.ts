export const sleep = (ms: number) => new Promise(resolve => setTimeout(r => resolve(r), ms))
