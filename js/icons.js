const SVG_NS = "http://www.w3.org/2000/svg";

const ICON_PATHS = {
  crown: [
    {
      tag: "path",
      attrs: {
        d: "M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 18z",
        fill: "currentColor",
        "fill-opacity": "0.25",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linejoin": "round"
      }
    },
    {
      tag: "path",
      attrs: {
        d: "M4 20h16",
        stroke: "currentColor",
        "stroke-width": "2.2",
        "stroke-linecap": "round"
      }
    }
  ],
  trophy: [
    {
      tag: "path",
      attrs: {
        d: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z",
        stroke: "currentColor",
        "stroke-width": "2.1",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      }
    },
    {
      tag: "path",
      attrs: {
        d: "M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      }
    }
  ],
  coin: [
    {
      tag: "circle",
      attrs: {
        cx: "12",
        cy: "12",
        r: "9",
        fill: "#ffca28",
        stroke: "#fff4b8",
        "stroke-width": "1.8"
      }
    },
    {
      tag: "circle",
      attrs: {
        cx: "12",
        cy: "12",
        r: "5.5",
        fill: "none",
        stroke: "#b86b00",
        "stroke-width": "1.5"
      }
    }
  ],
  gear: [
    {
      tag: "circle",
      attrs: {
        cx: "12",
        cy: "12",
        r: "3",
        stroke: "currentColor",
        "stroke-width": "2"
      }
    },
    {
      tag: "path",
      attrs: {
        d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
        stroke: "currentColor",
        "stroke-width": "1.8",
        "stroke-linejoin": "round"
      }
    }
  ],
  book: [
    {
      tag: "path",
      attrs: {
        d: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linecap": "round"
      }
    },
    {
      tag: "path",
      attrs: {
        d: "M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linejoin": "round"
      }
    }
  ],
  back: [
    {
      tag: "path",
      attrs: {
        d: "M15 18l-6-6 6-6",
        stroke: "currentColor",
        "stroke-width": "2.4",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      }
    }
  ],
  "sound-on": [
    {
      tag: "polygon",
      attrs: {
        points: "11 5 6 9 2 9 2 15 6 15 11 19 11 5",
        fill: "currentColor",
        "fill-opacity": "0.25",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linejoin": "round"
      }
    },
    {
      tag: "path",
      attrs: {
        d: "M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linecap": "round"
      }
    }
  ],
  "sound-off": [
    {
      tag: "polygon",
      attrs: {
        points: "11 5 6 9 2 9 2 15 6 15 11 19 11 5",
        fill: "currentColor",
        "fill-opacity": "0.2",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linejoin": "round"
      }
    },
    {
      tag: "path",
      attrs: {
        d: "M22 9l-6 6M16 9l6 6",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linecap": "round"
      }
    }
  ],
  music: [
    {
      tag: "path",
      attrs: {
        d: "M9 18V5l12-2v13",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      }
    },
    {
      tag: "circle",
      attrs: {
        cx: "6",
        cy: "18",
        r: "3",
        stroke: "currentColor",
        "stroke-width": "2"
      }
    },
    {
      tag: "circle",
      attrs: {
        cx: "18",
        cy: "16",
        r: "3",
        stroke: "currentColor",
        "stroke-width": "2"
      }
    }
  ],
  bot: [
    {
      tag: "rect",
      attrs: {
        x: "4",
        y: "7",
        width: "16",
        height: "12",
        rx: "3",
        stroke: "currentColor",
        "stroke-width": "2"
      }
    },
    {
      tag: "path",
      attrs: {
        d: "M12 3v4M9 13h.01M15 13h.01M9 16h6",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linecap": "round"
      }
    }
  ],
  plus: [
    {
      tag: "path",
      attrs: {
        d: "M12 5v14M5 12h14",
        stroke: "currentColor",
        "stroke-width": "2.4",
        "stroke-linecap": "round"
      }
    }
  ],
  close: [
    {
      tag: "path",
      attrs: {
        d: "M18 6L6 18M6 6l12 12",
        stroke: "currentColor",
        "stroke-width": "2.4",
        "stroke-linecap": "round"
      }
    }
  ],
  check: [
    {
      tag: "path",
      attrs: {
        d: "M20 6L9 17l-5-5",
        stroke: "currentColor",
        "stroke-width": "2.6",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      }
    }
  ],
  copy: [
    {
      tag: "rect",
      attrs: {
        x: "9",
        y: "9",
        width: "13",
        height: "13",
        rx: "2",
        stroke: "currentColor",
        "stroke-width": "2"
      }
    },
    {
      tag: "path",
      attrs: {
        d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linecap": "round"
      }
    }
  ],
  cards: [
    {
      tag: "rect",
      attrs: {
        x: "7",
        y: "3",
        width: "10",
        height: "18",
        rx: "2",
        stroke: "currentColor",
        "stroke-width": "2"
      }
    },
    {
      tag: "path",
      attrs: {
        d: "M7 12h10",
        stroke: "currentColor",
        "stroke-width": "1.8"
      }
    }
  ],
  timer: [
    {
      tag: "circle",
      attrs: {
        cx: "12",
        cy: "13",
        r: "8",
        stroke: "currentColor",
        "stroke-width": "2"
      }
    },
    {
      tag: "path",
      attrs: {
        d: "M12 9v4l2.5 2.5M9 2h6",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linecap": "round"
      }
    }
  ],
  sparkles: [
    {
      tag: "path",
      attrs: {
        d: "M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z",
        fill: "currentColor",
        "fill-opacity": "0.28",
        stroke: "currentColor",
        "stroke-width": "1.8",
        "stroke-linejoin": "round"
      }
    }
  ],
  drag: [
    {
      tag: "path",
      attrs: {
        d: "M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3",
        stroke: "currentColor",
        "stroke-width": "1.9",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      }
    }
  ]
};

/**
 * Create a clean SVG icon element (zero Unicode emojis).
 * @param {keyof typeof ICON_PATHS} name
 * @param {string} [className]
 * @returns {SVGSVGElement}
 */
export function createSvgIcon(name, className = "ui-icon") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  if (className) {
    svg.setAttribute("class", className);
  }

  const shapes = ICON_PATHS[name] || ICON_PATHS.sparkles;
  shapes.forEach((shape) => {
    const el = document.createElementNS(SVG_NS, shape.tag);
    Object.entries(shape.attrs).forEach(([k, v]) => {
      el.setAttribute(k, v);
    });
    svg.appendChild(el);
  });

  return svg;
}
