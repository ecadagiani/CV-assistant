import { keyframes } from 'styled-components';

export const verticalShake = ({ durationRatio = 1, shakeSize = '5px' }) => keyframes` 
  0% { transform: translateY(0) }
  ${Math.round(durationRatio * 25)}% { transform: translateY(${shakeSize}) }
  ${Math.round(durationRatio * 50)}% { transform: translateY(-${shakeSize}) }
  ${Math.round(durationRatio * 75)}% { transform: translateY(${shakeSize}) }
  ${Math.round(durationRatio * 100)}% { transform: translateY(0) } 
  100% { transform: translateY(0) }
`;
