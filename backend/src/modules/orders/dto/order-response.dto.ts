type MonetaryRecord = {
  originalPrice: bigint;
  currentPrice: bigint;
  discountAmount: bigint;
  payableAmount: bigint;
};

export const monetaryResponse = <T extends MonetaryRecord>(record: T) => ({
  ...record,
  originalPrice: Number(record.originalPrice),
  currentPrice: Number(record.currentPrice),
  discountAmount: Number(record.discountAmount),
  payableAmount: Number(record.payableAmount),
});
