import { poseFor } from '../pipocaPoses';

describe('poseFor', () => {
  it('shows the action drawing while an action plays', () => {
    expect(poseFor('eat', 'neutral', false)).toBe('eat');
    expect(poseFor('levelUp', 'happy', false)).toBe('celebrate');
    expect(poseFor('oops', 'happy', false)).toBe('sad');
  });

  it('keeps the mood drawing for hop and perk', () => {
    expect(poseFor('hop', 'worried', false)).toBe('worried');
    expect(poseFor('perk', 'neutral', false)).toBe('idle');
  });

  it('waves when asked, else follows the mood', () => {
    expect(poseFor(null, 'neutral', true)).toBe('wave');
    expect(poseFor(null, 'sleepy', false)).toBe('sleep');
    expect(poseFor(null, 'happy', false)).toBe('idle');
  });
});
