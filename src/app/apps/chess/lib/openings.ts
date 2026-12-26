export interface OpeningInfo {
  eco: string;
  name: string;
}

// Curated ECO Opening Table (sorted by prefix matching; longest matching prefix wins)
const OPENINGS: readonly { eco: string; name: string; moves: readonly string[] }[] = [
  // Open Games (1. e4 e5)
  { eco: "C20", name: "King's Pawn Game", moves: ["e4", "e5"] },
  { eco: "C23", name: "Bishop's Opening", moves: ["e4", "e5", "Bc4"] },
  { eco: "C25", name: "Vienna Game", moves: ["e4", "e5", "Nc3"] },
  { eco: "C30", name: "King's Gambit", moves: ["e4", "e5", "f4"] },
  { eco: "C33", name: "King's Gambit Accepted", moves: ["e4", "e5", "f4", "exf4"] },
  { eco: "C41", name: "Philidor Defense", moves: ["e4", "e5", "Nf3", "d6"] },
  { eco: "C42", name: "Petrov's Defense", moves: ["e4", "e5", "Nf3", "Nf6"] },
  { eco: "C44", name: "Scotch Game", moves: ["e4", "e5", "Nf3", "Nc6", "d4"] },
  { eco: "C45", name: "Scotch Game", moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4"] },
  { eco: "C47", name: "Four Knights Game", moves: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6"] },
  { eco: "C48", name: "Four Knights Spanish", moves: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "Bb5"] },
  { eco: "C50", name: "Italian Game", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4"] },
  { eco: "C51", name: "Evans Gambit", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "b4"] },
  { eco: "C53", name: "Giuoco Piano", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"] },
  { eco: "C54", name: "Giuoco Piano, Classical", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3"] },
  { eco: "C55", name: "Two Knights Defense", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6"] },
  { eco: "C57", name: "Fried Liver Attack", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "Ng5"] },
  { eco: "C60", name: "Ruy Lopez", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5"] },
  { eco: "C65", name: "Ruy Lopez, Berlin Defense", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "Nf6"] },
  { eco: "C70", name: "Ruy Lopez, Morphy Defense", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6"] },
  { eco: "C78", name: "Ruy Lopez, Archangel", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6"] },
  { eco: "C84", name: "Ruy Lopez, Closed", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7"] },

  // Semi-Open Games (1. e4 ...)
  { eco: "B00", name: "King's Pawn Opening", moves: ["e4"] },
  { eco: "B01", name: "Scandinavian Defense", moves: ["e4", "d5"] },
  { eco: "B02", name: "Alekhine's Defense", moves: ["e4", "Nf6"] },
  { eco: "B06", name: "Modern Defense", moves: ["e4", "g6"] },
  { eco: "B07", name: "Pirc Defense", moves: ["e4", "d6", "d4", "Nf6"] },
  { eco: "B10", name: "Caro-Kann Defense", moves: ["e4", "c6"] },
  { eco: "B12", name: "Caro-Kann, Advance", moves: ["e4", "c6", "d4", "d5", "e5"] },
  { eco: "B13", name: "Caro-Kann, Exchange", moves: ["e4", "c6", "d4", "d5", "exd5"] },
  { eco: "B18", name: "Caro-Kann, Classical", moves: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5"] },
  { eco: "B20", name: "Sicilian Defense", moves: ["e4", "c5"] },
  { eco: "B21", name: "Sicilian, Smith-Morra Gambit", moves: ["e4", "c5", "d4", "cxd4", "c3"] },
  { eco: "B22", name: "Sicilian, Alapin Variation", moves: ["e4", "c5", "c3"] },
  { eco: "B23", name: "Sicilian, Closed", moves: ["e4", "c5", "Nc3"] },
  { eco: "B30", name: "Sicilian, Rossolimo", moves: ["e4", "c5", "Nf3", "Nc6", "Bb5"] },
  { eco: "B33", name: "Sicilian, Sveshnikov", moves: ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "e5"] },
  { eco: "B50", name: "Sicilian Defense", moves: ["e4", "c5", "Nf3", "d6"] },
  { eco: "B70", name: "Sicilian, Dragon Variation", moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "g6"] },
  { eco: "B90", name: "Sicilian, Najdorf Variation", moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"] },
  { eco: "C00", name: "French Defense", moves: ["e4", "e6"] },
  { eco: "C01", name: "French, Exchange Variation", moves: ["e4", "e6", "d4", "d5", "exd5"] },
  { eco: "C02", name: "French, Advance Variation", moves: ["e4", "e6", "d4", "d5", "e5"] },
  { eco: "C03", name: "French, Tarrasch Variation", moves: ["e4", "e6", "d4", "d5", "Nd2"] },
  { eco: "C10", name: "French, Paulsen / Rubinstein", moves: ["e4", "e6", "d4", "d5", "Nc3"] },
  { eco: "C11", name: "French, Classical", moves: ["e4", "e6", "d4", "d5", "Nc3", "Nf6"] },
  { eco: "C15", name: "French, Winawer Variation", moves: ["e4", "e6", "d4", "d5", "Nc3", "Bb4"] },

  // Closed Games (1. d4 d5)
  { eco: "D00", name: "Queen's Pawn Game", moves: ["d4"] },
  { eco: "D02", name: "London System", moves: ["d4", "d5", "Nf3", "Nf6", "Bf4"] },
  { eco: "D00", name: "London System", moves: ["d4", "d5", "Bf4"] },
  { eco: "D00", name: "London System", moves: ["d4", "Nf6", "Bf4"] },
  { eco: "D06", name: "Queen's Gambit", moves: ["d4", "d5", "c4"] },
  { eco: "D10", name: "Slav Defense", moves: ["d4", "d5", "c4", "c6"] },
  { eco: "D15", name: "Slav Defense, Classical", moves: ["d4", "d5", "c4", "c6", "Nf3", "Nf6", "Nc3"] },
  { eco: "D20", name: "Queen's Gambit Accepted", moves: ["d4", "d5", "c4", "dxc4"] },
  { eco: "D30", name: "Queen's Gambit Declined", moves: ["d4", "d5", "c4", "e6"] },
  { eco: "D37", name: "QGD, Three Knights", moves: ["d4", "d5", "c4", "e6", "Nf3", "Nf6", "Nc3"] },
  { eco: "D43", name: "Semi-Slav Defense", moves: ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "Nf3", "c6"] },

  // Indian Defenses (1. d4 Nf6)
  { eco: "A45", name: "Indian Game", moves: ["d4", "Nf6"] },
  { eco: "A45", name: "Trompowsky Attack", moves: ["d4", "Nf6", "Bg5"] },
  { eco: "A60", name: "Benoni Defense", moves: ["d4", "Nf6", "c4", "c5"] },
  { eco: "A80", name: "Dutch Defense", moves: ["d4", "f5"] },
  { eco: "E00", name: "Catalan Opening", moves: ["d4", "Nf6", "c4", "e6", "g3"] },
  { eco: "E12", name: "Queen's Indian Defense", moves: ["d4", "Nf6", "c4", "e6", "Nf3", "b6"] },
  { eco: "E20", name: "Nimzo-Indian Defense", moves: ["d4", "Nf6", "c4", "e6", "Nc3", "Bb4"] },
  { eco: "E60", name: "King's Indian Defense", moves: ["d4", "Nf6", "c4", "g6"] },
  { eco: "E61", name: "King's Indian Defense", moves: ["d4", "Nf6", "c4", "g6", "Nc3"] },
  { eco: "E62", name: "King's Indian, Fianchetto", moves: ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7", "Nf3", "O-O", "g3"] },
  { eco: "E80", name: "King's Indian, Sämisch", moves: ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7", "e4", "d6", "f3"] },
  { eco: "D80", name: "Grünfeld Defense", moves: ["d4", "Nf6", "c4", "g6", "Nc3", "d5"] },

  // Flank Openings
  { eco: "A00", name: "Polish / Orangutan Opening", moves: ["b4"] },
  { eco: "A01", name: "Nimzowitsch-Larsen Attack", moves: ["b3"] },
  { eco: "A02", name: "Bird's Opening", moves: ["f4"] },
  { eco: "A04", name: "Réti / Zukertort Opening", moves: ["Nf3"] },
  { eco: "A05", name: "Réti Opening", moves: ["Nf3", "Nf6"] },
  { eco: "A10", name: "English Opening", moves: ["c4"] },
  { eco: "A20", name: "English, Reversed Sicilian", moves: ["c4", "e5"] },
  { eco: "A30", name: "English, Symmetrical", moves: ["c4", "c5"] },
];

function stripAnnotations(san: string): string {
  return san.replace(/[+#!?]+$/g, "");
}

export function detectOpening(notation: readonly string[]): OpeningInfo | null {
  if (notation.length === 0) return null;
  const cleaned = notation.slice(0, 12).map(stripAnnotations);

  let bestMatch: { eco: string; name: string; len: number } | null = null;
  for (const op of OPENINGS) {
    if (op.moves.length > cleaned.length) continue;
    let matches = true;
    for (let i = 0; i < op.moves.length; i++) {
      if (cleaned[i] !== op.moves[i]) {
        matches = false;
        break;
      }
    }
    if (matches && (!bestMatch || op.moves.length > bestMatch.len)) {
      bestMatch = { eco: op.eco, name: op.name, len: op.moves.length };
    }
  }

  return bestMatch ? { eco: bestMatch.eco, name: bestMatch.name } : null;
}
