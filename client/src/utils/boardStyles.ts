import { Chess } from 'chess.js';
import { defaultPieces, type PieceRenderObject } from 'react-chessboard';

export type BoardTheme = 'monochrome' | 'classic';

export const MONOCHROME_PIECES: PieceRenderObject = Object.fromEntries(
  Object.entries(defaultPieces).map(([pieceKey, renderPiece]) => {
    const isWhitePiece = pieceKey.startsWith('w');
    return [
      pieceKey,
      (props) =>
        renderPiece({
          ...props,
          fill: isWhitePiece ? '#f8fafc' : '#181a21',
          svgStyle: {
            ...props?.svgStyle,
            filter: isWhitePiece
              ? 'drop-shadow(0 2px 4px rgba(0,0,0,0.65))'
              : 'drop-shadow(0 0 1px rgba(244,244,245,0.92)) drop-shadow(0 0 1.4px rgba(244,244,245,0.55)) drop-shadow(0 2px 4px rgba(0,0,0,0.75))',
          },
        }),
    ];
  })
);

export function findCheckedKingSquare(fen: string): string | null {
  try {
    const chess = new Chess(fen);
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (const row of board) {
      for (const cell of row) {
        if (cell && cell.type === 'k' && cell.color === turn) {
          return cell.square;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function getBoardVisualConfig(boardTheme: BoardTheme) {
  const isClassic = boardTheme === 'classic';
  return {
    pieces: isClassic ? defaultPieces : MONOCHROME_PIECES,
    darkSquareStyle: isClassic
      ? { backgroundColor: '#739552' }
      : {
          backgroundColor: '#111217',
          backgroundImage:
            'repeating-linear-gradient(135deg, rgba(255,255,255,0.055) 0px, rgba(255,255,255,0.055) 1px, transparent 1px, transparent 5px)',
        },
    lightSquareStyle: isClassic
      ? { backgroundColor: '#ebecd0' }
      : { backgroundColor: '#191b22' },
    darkSquareNotationStyle: {
      color: isClassic ? '#ebecd0' : 'rgba(228, 228, 231, 0.45)',
    },
    lightSquareNotationStyle: {
      color: isClassic ? '#739552' : 'rgba(228, 228, 231, 0.45)',
    },
  };
}
