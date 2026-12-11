import PaddleCanvasGame from '../paddle/PaddleCanvasGame';
import type { GameEngineProps } from '../core/types';

export default function FruitCatchGame(props: GameEngineProps) {
  return <PaddleCanvasGame {...props} kind="fruit" />;
}
