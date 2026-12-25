type Draw = (rects: DOMRectList, options?: Record<string, unknown>) => SVGElement
export class Overlayer {
  static highlight: Draw
  static underline: Draw
  static outline: Draw
}
