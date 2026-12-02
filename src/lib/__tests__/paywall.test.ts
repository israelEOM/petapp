import { offerHeadline } from '../paywall';

describe('offerHeadline', () => {
  it('shield headline', () => {
    expect(offerHeadline('shield', 'Thor').title).toBe('Até 3 escudos para dias corridos');
  });

  it('onboarding kicker names the pet', () => {
    expect(offerHeadline('onboarding', 'Thor').kicker).toContain('THOR');
  });
});
