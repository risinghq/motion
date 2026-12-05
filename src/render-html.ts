import type { HTMLRenderState, IProjectionNode, MotionStyle } from "motion-dom";

/**
 * Writes a built render state to an element's inline style. motion-dom
 * exports `buildHTMLStyles` and the projection's style writer, but no writer
 * for the base styles.
 *
 * The projection writes after the base styles so its transform composes over
 * them. CSS variables are written last; they only take `setProperty`.
 */
export function renderHTML(
  element: HTMLElement,
  { style, vars }: HTMLRenderState,
  styleProp?: MotionStyle,
  projection?: IProjectionNode,
): void {
  const elementStyle = element.style;

  for (const key in style) {
    elementStyle[key as unknown as number] = style[key] as string;
  }

  projection?.applyProjectionStyles(elementStyle, styleProp);

  for (const key in vars) {
    elementStyle.setProperty(key, vars[key] as string);
  }
}
