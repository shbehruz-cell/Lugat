import {type CSSProperties} from "react"

const flakes = [
  [639, 551, 16, 0.62, 5],
  [550, 132, 15, 0.62, 34],
  [41, 787, 14, 0.42, 58],
  [782, 159, 20, 0.65, 25],
  [266, 367, 31, 0.59, 30],
  [369, 368, 28, 0.48, 16],
  [20, 271, 22, 0.47, 21],
  [561, 618, 19, 0.88, 16],
  [578, 585, 13, 0.83, 40],
  [679, 141, 15, 0.39, 2],
  [1, 523, 14, 0.57, 5],
  [604, 283, 20, 0.74, 56],
  [741, 568, 21, 0.88, 28],
  [745, 251, 24, 0.48, 6],
  [780, 435, 29, 0.6, 18],
  [264, 378, 11, 0.68, 32],
  [606, 313, 24, 0.37, 50],
  [653, 545, 12, 0.56, 51],
  [647, 507, 27, 0.52, 40],
  [629, 685, 29, 0.61, 38],
  [731, 348, 21, 0.73, 11],
  [764, 29, 26, 0.45, 43],
  [686, 290, 18, 0.6, 4],
  [259, 831, 12, 0.72, 29],
  [376, 838, 23, 0.82, 6],
  [500, 473, 29, 0.6, 39],
  [746, 705, 31, 0.58, 51],
  [254, 834, 18, 0.77, 4],
  [594, 283, 30, 0.63, 9],
  [657, 577, 23, 0.57, 47],
  [745, 325, 19, 0.54, 39],
  [696, 448, 14, 0.56, 11],
  [679, 589, 29, 0.64, 48],
  [613, 595, 15, 0.39, 20],
  [206, 791, 19, 0.72, 11],
  [756, 161, 23, 0.37, 11],
  [74, 828, 15, 0.76, 14],
  [489, 488, 13, 0.74, 54],
  [607, 26, 31, 0.38, 23],
  [687, 623, 30, 0.75, 19],
  [77, 794, 17, 0.52, 13],
  [306, 429, 13, 0.59, 30],
  [530, 614, 17, 0.86, 27],
]

const dots = [
  [353, 432, 5, 0.53],
  [776, 473, 4, 0.65],
  [703, 382, 4, 0.28],
  [663, 436, 4, 0.43],
  [612, 45, 5, 0.4],
  [840, 572, 3, 0.31],
  [18, 833, 3, 0.45],
  [627, 265, 3, 0.61],
  [354, 776, 3, 0.48],
  [138, 421, 2, 0.35],
  [629, 396, 2, 0.47],
  [89, 351, 5, 0.34],
  [27, 110, 3, 0.54],
  [25, 466, 5, 0.36],
  [533, 770, 3, 0.63],
  [802, 697, 3, 0.42],
  [818, 240, 4, 0.39],
  [135, 799, 3, 0.5],
  [600, 240, 4, 0.48],
  [601, 835, 2, 0.49],
  [285, 483, 3, 0.48],
  [784, 391, 4, 0.6],
  [73, 771, 3, 0.39],
  [829, 707, 3, 0.49],
  [45, 402, 4, 0.31],
  [79, 0, 3, 0.44],
  [3, 538, 3, 0.29],
]

const HEIGHT = 868

function fall(y: number, duration: number): CSSProperties {
  return {
    animationDuration: duration + "s",
    animationDelay: -((y + 40) / (HEIGHT + 40)) * duration + "s",
  }
}

export function Snowfall() {
  return <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden [container-type:size]">
    {flakes.map(([x, y, size, opacity, rotation], index) => <img
      key={"flake" + index}
      src="/icons/login/flake.svg"
      alt=""
      style={{left: x, top: y, width: size + 2, height: size + 2, opacity, transform: "rotate(" + rotation + "deg)", "--y": y, "--r": rotation + "deg", ...fall(y, 16 + index % 7 * 2)} as CSSProperties}
      className="absolute max-w-none motion-safe:animate-[snow-fall_linear_infinite]"
    />)}

    {dots.map(([x, y, size, opacity], index) => <div
      key={"dot" + index}
      style={{left: x, top: y, width: size, height: size, opacity, "--y": y, "--r": "0deg", ...fall(y, 20 + index % 5 * 3)} as CSSProperties}
      className="absolute rounded-full bg-white motion-safe:animate-[snow-fall_linear_infinite]"
    />)}
  </div>
}
