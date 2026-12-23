/**
 * The head and its neck, as flat facets. Their large planes are what makes the head readable through the cells: a
 * rounded skull would give a gradient, which reads as an egg.
 *
 * The chin is near y = -1 and the crown near y = 1; the face looks toward z. Only one half is written (x > 0): a name
 * with a minus is the mirror of a vertex, and a facet that is not its own mirror is there twice.
 */
import type { Vector } from '../math.ts';

export type MeshSource = {
  /** The corners of each facet, turning left when seen from outside; a bar between two facets. */
  facets: readonly string[];
  vertices: Readonly<Record<string, Vector>>;
};

/**
 * The first letter of a vertex says where it is: A the middle line, B the brow, C the bottom of the mouth, E the eye,
 * F the forehead, G and K the cheek, H the chin, J the jaw, L and M the lips, N the nose, P the crown, Q and S the nape,
 * T the temple, U under the jaw. The code reads the names too: `jaw.ts` to know what the jaw moves,
 * and `kindOf` to know which facets are an eye, a lip or the mouth.
 */
export const HEAD: MeshSource = {
  facets: [
    // the crown and the forehead
    '-P1 P1 A0 | A0 P1 P2 | A0 P2 P3 | A0 P3 -P3 | P1 -P1 -F2 F2 | P1 F2 F6 | P1 F6 P2 | P2 F6 T2',
    'P2 T2 T3 P3 | P3 T3 Q1 | P3 Q1 -P3 | -B1 B1 F2 -F2 | B1 B2 F2 | B2 F6 F2 | B2 B3 F6 | B3 T1 F6',
    // the sides and the nape
    'T1 T2 F6 | T1 T4 T2 | T4 T3 T2 | T4 Q2 T3 | Q2 Q1 T3 | Q2 -Q2 Q1 | Q5 -Q5 -Q2 Q2 | S5 Q5 Q2 | T4 S5 Q2',
    'K3 S5 T4 | T1 K3 T4 | K2 K3 T1 | B3 K2 T1 | E2 K2 B3',
    // the nose and the lip under it
    'N1 E1 B1 | B1 -B1 -N1 N1 | N1 -N1 -N2 N2 | N2 A6 N3 | N2 -N2 A6 | -L1 L1 A6 | L1 M1 N3 A6',
    // the mouth, from the upper lip to the lower one
    'M1 K4 K1 N3 | L1 -L1 -LU LU | LU M1 L1 | LU -LU -C0 C0 | C0 M1 LU | C0 -C0 -LD LD | LD M1 C0',
    'LD -LD -L2 L2 | L2 M1 LD',
    // the chin, the cheeks and the jaw
    'L2 -L2 -L3 L3 | L3 M1 L2 | L3 -L3 -H1 H1 | H1 -H1 -H2 H2 | H3 K4 M1 L3 | H1 H3 L3 | H2 H3 H1 | K4 K2 K1',
    'K4 J1 J2 K2 | J2 K3 K2 | H3 J1 K4 | H2 -H2 U0',
    // under the jaw
    'U0 J1 H3 H2 | U0 U1 J2 J1 | S5 K3 J2 | U1 S5 J2 | Q5 S5 U1 | -U1 U1 U0 | -U1 -Q5 Q5 U1',
    // the brows and the eyes
    'E3 E4 B2 B1 | E1 E3 B1 | E4 E2 B3 B2 | E5 E6 E2 E4 E3 E1 | G1 E5 E1 | G1 G2 E6 E5 | G2 E2 E6',
    // the sides of the nose, and the cheeks under the eyes
    'G1 E1 N1 | N1 N2 N3 G1 | G1 N3 K1 | K1 G2 G1 | K1 K2 G2 | G2 K2 E2',
  ],
  vertices: {
    A0: [0, 0.985, -0.15],
    A6: [0, -0.415, 0.8],
    B1: [0.15, 0.175, 0.755],
    B2: [0.4, 0.19, 0.675],
    B3: [0.545, 0.075, 0.49],
    C0: [0.06, -0.609, 0.755],
    E1: [0.13, 0.012, 0.655],
    E2: [0.482, -0.018, 0.548],
    E3: [0.19, 0.1, 0.69],
    E4: [0.39, 0.105, 0.625],
    E5: [0.205, -0.072, 0.625],
    E6: [0.38, -0.062, 0.57],
    F2: [0.29, 0.6, 0.65],
    F6: [0.53, 0.54, 0.34],
    G1: [0.125, -0.1, 0.69],
    G2: [0.44, -0.108, 0.606],
    H1: [0.175, -0.885, 0.77],
    H2: [0.17, -0.99, 0.685],
    H3: [0.295, -0.925, 0.56],
    J1: [0.43, -0.845, 0.35],
    J2: [0.562, -0.55, 0],
    K1: [0.335, -0.33, 0.625],
    K2: [0.575, -0.13, 0.37],
    K3: [0.6, -0.2, 0.02],
    K4: [0.405, -0.6, 0.53],
    L1: [0.078, -0.545, 0.82],
    L2: [0.11, -0.664, 0.814],
    L3: [0.122, -0.738, 0.804],
    LD: [0.075, -0.616, 0.803],
    LU: [0.078, -0.602, 0.803],
    M1: [0.165, -0.634, 0.722],
    N1: [0.055, 0.04, 0.765],
    N2: [0.08, -0.3, 0.955],
    N3: [0.16, -0.365, 0.765],
    P1: [0.25, 0.92, 0.28],
    P2: [0.4, 0.87, -0.15],
    P3: [0.26, 0.84, -0.58],
    Q1: [0, 0.62, -0.86],
    Q2: [0.36, 0.08, -0.8],
    Q5: [0.26, -0.42, -0.64],
    S5: [0.46, -0.34, -0.46],
    T1: [0.61, 0.14, 0.16],
    T2: [0.632, 0.38, -0.1],
    T3: [0.5, 0.5, -0.58],
    T4: [0.622, 0.06, -0.28],
    U0: [0, -0.82, 0.16],
    U1: [0.26, -0.66, -0.1],
  },
};

/** From the inside of the jaw (a) down to the shoulders (c), which the cells never reach: see `NECK_END`. */
export const NECK: MeshSource = {
  facets: [
    'b1 a1 a0 | b0 b1 a0 | b2 a2 a1 | b1 b2 a1 | b2 b3 a3 a2 | b3 b4 a4 a3 | c0 b1 b0 | c0 c1 b1 | c1 b2 b1',
    'c1 c2 b2 | c2 b3 b2 | c2 c3 b3 | c3 c4 b4 b3 | a0 a1 -a1 | a1 a2 -a2 -a1 | a2 a3 -a3 -a2 | a3 a4 -a3',
    '-c1 c1 c0 | -c1 -c2 c2 c1 | -c2 -c3 c3 c2 | -c3 c4 c3',
  ],
  vertices: {
    a0: [0, -0.5, 0.1],
    a1: [0.27, -0.42, 0.02],
    a2: [0.42, -0.3, -0.25],
    a3: [0.33, -0.4, -0.55],
    a4: [0, -0.4, -0.68],
    b0: [0, -1.08, 0.06],
    b1: [0.24, -1.06, 0.06],
    b2: [0.42, -1.02, -0.24],
    b3: [0.34, -1, -0.58],
    b4: [0, -1, -0.7],
    c0: [0, -1.62, 0.12],
    c1: [0.4, -1.62, 0.14],
    c2: [1.02, -1.62, -0.3],
    c3: [0.5, -1.62, -0.74],
    c4: [0, -1.62, -0.78],
  },
};

/** The neck comes apart on its way down, and nothing is left of it at this height. */
export const NECK_END = -1.4;

/** The closed mouth: its line, and the opening, are drawn around this height. */
export const MOUTH = {
  /** How fast the line falls from the middle to the corners: on a curved face, a straight one reads as a smile. */
  fall: 0.13,
  halfWidth: 0.165,
  height: -0.609,
};
