import { createEffect, onCleanup, type Accessor } from "solid-js";

/**
 * Something an element does only while its props ask for it: listen for
 * hover, observe the viewport, accept a drag.
 */
export interface Feature<TNode, TKey extends readonly unknown[]> {
  /**
   * What starting the feature depends on, read in a tracking scope, or
   * `undefined` while the props do not ask for it. A change to any entry
   * restarts it.
   */
  key(): TKey | undefined;
  /** Attaches the feature to the node and returns what detaches it. */
  start(node: TNode, key: TKey): VoidFunction;
}

/** Lets features with different keys share one list. */
export const feature = <TNode, TKey extends readonly unknown[]>(
  definition: Feature<TNode, TKey>,
) => definition as unknown as Feature<TNode, readonly unknown[]>;

const sameKey = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length &&
  a.every((entry, index) => Object.is(entry, b[index]));

/**
 * Runs every feature an element names from one effect.
 *
 * Elements mostly name none, and a mount creates thousands of them, so the
 * reactive nodes are what costs: an effect and a memo per feature would be a
 * dozen nodes for an element with no gesture props at all. One effect reads
 * every key and restarts only the features whose key changed.
 */
export function watchFeatures<TNode>(
  element: Accessor<TNode | undefined>,
  features: ReadonlyArray<Feature<TNode, readonly unknown[]>>,
): void {
  let node: TNode | undefined;
  const running: Array<
    { key: readonly unknown[]; stop: VoidFunction } | undefined
  > = [];
  const stop = (index: number) => {
    running[index]?.stop();
    running[index] = undefined;
  };
  onCleanup(() => features.forEach((_, index) => stop(index)));

  createEffect(
    () => {
      const current = element();
      return current === undefined
        ? undefined
        : { node: current, keys: features.map((entry) => entry.key()) };
    },
    (next) => {
      if (next?.node !== node) features.forEach((_, index) => stop(index));
      node = next?.node;
      features.forEach((entry, index) => {
        const key = next?.keys[index];
        const previous = running[index];
        if (previous && key && sameKey(previous.key, key)) return;
        stop(index);
        if (next && key) {
          running[index] = { key, stop: entry.start(next.node, key) };
        }
      });
    },
  );
}
