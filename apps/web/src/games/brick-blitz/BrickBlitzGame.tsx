import PaddleCanvasGame from '../paddle/PaddleCanvasGame';
import type { GameEngineProps } from '../core/types';

export default function BrickBlitzGame(props: GameEngineProps) {
  return <PaddleCanvasGame {...props} kind="brick" />;
}
