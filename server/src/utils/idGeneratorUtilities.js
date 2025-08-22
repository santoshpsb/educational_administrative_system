const Counter = require("../models/entityIdCounterModel");

const getNextId = async (prefix) => {
  const counter = await Counter.findOneAndUpdate(
    { prefix },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  const number = String(counter.seq).padStart(4, "0"); // → 0001, 0002...
  return `${prefix}${number}`;
};

module.exports = getNextId;
