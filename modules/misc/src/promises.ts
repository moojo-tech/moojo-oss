import { shouldNeverHappen } from '@moojo/misc-constructs'

import { executeWorkItems } from './execute-work-items.js'

/**
 * A function that transforms an input value into an array of output values.
 * Used with `flatMap` to enable one-to-many or one-to-zero transformations.
 *
 * @typeParam A - The input type
 * @typeParam B - The output type
 * @param input - The value to transform
 * @param index - The index of the input in the original array
 * @returns A promise resolving to an array of transformed values
 */
export type Mapper<A, B> = (input: A, index: number) => Promise<B[]>

interface Reifiable<X> {
  reify(concurrency?: number): Promise<X[]>
}

type ForEachCallback<T> = (item: T, index: number) => Promise<void> | void

/**
 * Base class for promise pipeline stages providing chainable transformation methods.
 * @typeParam B - The type of items in this stage
 */
abstract class AbstractStage<B> implements Reifiable<B> {
  /**
   * Executes the pipeline and returns all results as an array.
   * @param concurrency - Maximum number of concurrent operations (default: 16)
   * @returns A promise resolving to an array of all results
   */
  abstract reify(concurrency?: number): Promise<B[]>

  /**
   * Transforms each item into zero or more items (one-to-many transformation).
   * @typeParam C - The output type
   * @param mapper - Function that transforms each item into an array of results
   * @returns A new stage with the transformed items
   */
  flatMap<C>(mapper: Mapper<B, C>) {
    return new TransformStage(this, mapper)
  }

  /**
   * Transforms each item into exactly one item (one-to-one transformation).
   * @typeParam C - The output type
   * @param mapper - Function that transforms each item
   * @returns A new stage with the transformed items
   */
  map<C>(mapper: (b: B, index: number) => C | Promise<C>) {
    return this.flatMap(async (b, i) => [await mapper(b, i)])
  }

  /**
   * Filters items based on a predicate.
   * @param predicate - Function that returns true for items to keep
   * @returns A new stage containing only items that pass the predicate
   */
  filter(predicate: (b: B, index: number) => boolean | Promise<boolean>) {
    return this.flatMap(async (b, i) => ((await predicate(b, i)) ? [b] : []))
  }

  /**
   * Executes a callback for each item with a specified concurrency limit.
   * @param concurrency - Maximum number of concurrent operations
   * @param callback - Function to execute for each item
   */
  forEach(concurrency: number, callback: ForEachCallback<B>): Promise<void>
  /**
   * Executes a callback for each item with default concurrency.
   * @param callback - Function to execute for each item
   */
  forEach(callback: ForEachCallback<B>): Promise<void>
  async forEach(...args: [ForEachCallback<B>] | [number, ForEachCallback<B>]): Promise<void> {
    const len = args.length

    if (len === 1) {
      await this.map(args[0]).reify()
    } else if (len === 2) {
      await this.map(args[1]).reify(args[0])
    } else {
      shouldNeverHappen(len)
    }
  }
}

/**
 * Initial stage that wraps an array of values or promises.
 * @typeParam A - The type of items in the source array
 */
class SourceStage<A> extends AbstractStage<A> {
  constructor(private readonly input: Promise<A>[]) {
    super()
  }

  async reify() {
    return await Promise.all(this.input)
  }
}

/**
 * Stage that applies a transformation to items from a previous stage.
 * @typeParam A - The input type from the previous stage
 * @typeParam B - The output type after transformation
 */
class TransformStage<A, B> extends AbstractStage<B> {
  constructor(private readonly earlier: Reifiable<A>, private readonly mapper: Mapper<A, B>) {
    super()
  }

  async reify(concurrency = 16) {
    const as = await this.earlier.reify(concurrency)

    const unflattened = await executeWorkItems(as, this.mapper, concurrency)
    return unflattened.flat()
  }
}

/**
 * Creates a concurrent processing pipeline for arrays of values or promises.
 *
 * This function provides a fluent, chainable API for transforming arrays using familiar
 * methods like `filter`, `map`, and `flatMap`. The pipeline executes when you finalize it with
 * `.reify()` to produce results or `.forEach()` to perform side effects.
 *
 * **Key features:**
 * - **Automatic concurrency control**: Built-in concurrency limiting (default: 16) prevents
 *   overwhelming external resources (APIs, databases, file systems), a common risk when
 *   applying async operations to large arrays.
 * - **Syntactic simplicity**: The chainable API produces clean, readable code, avoiding the
 *   complexity of manually combining `Promise.all()` with array methods and the need for
 *   auxiliary variables to hold intermediate results.
 * - **Lazy evaluation**: Transformations don't execute until you finalize the pipeline.
 * - **Order preservation**: Results return in original input order regardless of completion timing.
 *
 * **Best practice:**
 * - Use this for arrays of unknown or dynamic size.
 * - Use `Promise.all()` only for small, fixed-size arrays.
 *
 * @typeParam A - The type of items in the input array
 * @param input - Array of values or promises to process
 * @returns A pipeline stage with transformation methods
 *
 * @example
 * // Transform items with default concurrency
 * const results = await promises(items)
 *   .map(async item => processItem(item))
 *   .reify()
 *
 * @example
 * // Control concurrency explicitly
 * const results = await promises(items)
 *   .map(async item => processItem(item))
 *   .reify(5)
 *
 * @example
 * // Chain filter and map operations
 * const results = await promises(items)
 *   .filter(item => item.isActive)
 *   .map(item => item.name)
 *   .reify()
 *
 * @example
 * // Execute side effects with concurrency limit
 * await promises(items).forEach(10, async item => {
 *   await processItem(item)
 * })
 */
export function promises<A>(input: (A | Promise<A>)[]) {
  return new SourceStage(input.map(at => Promise.resolve(at)))
}
