import { useState } from 'react';
import type { Character } from '../types/game';

interface CharacterAvatarProps {
  character: Character;
  size?: number;
}

export function CharacterAvatar({ character, size = 58 }: CharacterAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (character.portrait && !imgFailed) {
    return (
      <img
        src={character.portrait}
        alt={character.name}
        className="char-portrait"
        style={{ width: size, height: size }}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <div
      className="char-monogram"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 32% 28%, ${character.crestColor}cc 0%, #1b140e 85%)`,
        fontSize: Math.max(13, Math.round(size * 0.31)),
        position: 'relative',
      }}
      title={character.name}
    >
      <span>{character.monogram}</span>
    </div>
  );
}
