/**
 * Official deepseek-flash pricing in CNY per 1M tokens (2026-11 price table).
 * Peak: Beijing time Mon-Fri 09:00-12:00 and 14:00-18:00, excluding public
 * holidays. Everything else is off-peak, at half the peak rate.
 */
export const PRICING = {
  model: 'deepseek-flash',
  currency: 'CNY',
  unit: 1_000_000,
  cacheHit: { peak: 0.04, offPeak: 0.02 },
  input: { peak: 2, offPeak: 1 },
  output: { peak: 8, offPeak: 4 },
};

export function isPeak(date = new Date()) {
  const day = date.getDay();
  if (day === 0 || day === 6) return false;
  const hour = date.getHours();
  return (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18);
}

export function estimateCost(tokens, date = new Date()) {
  const band = isPeak(date) ? 'peak' : 'offPeak';
  const cacheHit = Math.max(0, Number(tokens.cacheReadTokens ?? tokens.cache_read_tokens ?? 0));
  const cacheMiss = Math.max(0, Number(tokens.inputTokens ?? tokens.input_tokens ?? 0))
    + Math.max(0, Number(tokens.cacheWriteTokens ?? tokens.cache_write_tokens ?? 0));
  const output = Math.max(0, Number(tokens.outputTokens ?? tokens.output_tokens ?? 0));
  return (
    cacheHit * PRICING.cacheHit[band]
    + cacheMiss * PRICING.input[band]
    + output * PRICING.output[band]
  ) / PRICING.unit;
}

export function pricingSnapshot(date = new Date()) {
  const band = isPeak(date) ? 'peak' : 'offPeak';
  return {
    model: PRICING.model,
    currency: PRICING.currency,
    period: band,
    cacheHit: PRICING.cacheHit[band],
    input: PRICING.input[band],
    output: PRICING.output[band],
    note: '按 DeepSeek 官方峰谷价估算，不含法定节假日；以账号实际扣费为准。',
  };
}
