import Transaction from '../models/Transaction.js';
import { AppError } from '../middleware/errorHandler.js';
import { resolveDataset } from '../utils/datasetResolver.js';

export async function listTransactions(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const skip = (page - 1) * limit;

    const filter = { datasetId: dataset._id };

    if (req.query.accountId) {
      const acc = String(req.query.accountId).trim().toUpperCase();
      filter.$or = [{ fromAccount: acc }, { toAccount: acc }];
    }
    if (req.query.fromAccount) {
      filter.fromAccount = String(req.query.fromAccount).trim().toUpperCase();
    }
    if (req.query.toAccount) {
      filter.toAccount = String(req.query.toAccount).trim().toUpperCase();
    }
    if (req.query.bank) {
      const bank = String(req.query.bank).trim();
      filter.$and = filter.$and || [];
      filter.$and.push({ $or: [{ fromBank: bank }, { toBank: bank }] });
    }
    if (req.query.channel) {
      filter.channel = String(req.query.channel).trim().toUpperCase();
    }
    if (req.query.minAmount || req.query.maxAmount) {
      filter.amount = {};
      if (req.query.minAmount) filter.amount.$gte = Number(req.query.minAmount);
      if (req.query.maxAmount) filter.amount.$lte = Number(req.query.maxAmount);
    }
    if (req.query.startDate || req.query.endDate) {
      filter.timestamp = {};
      if (req.query.startDate) filter.timestamp.$gte = new Date(req.query.startDate);
      if (req.query.endDate) filter.timestamp.$lte = new Date(req.query.endDate);
    }

    const [total, transactions] = await Promise.all([
      Transaction.countDocuments(filter),
      Transaction.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .select('-__v')
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data: transactions,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getTransactionDetails(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const transactionId = String(req.params.transactionId).trim().toUpperCase();

    const txn = await Transaction.findOne({
      datasetId: dataset._id,
      transactionId,
    })
      .select('-__v')
      .lean();

    if (!txn) {
      return next(
        new AppError(`Transaction ${transactionId} not found in dataset.`, 404)
      );
    }

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      data: txn,
    });
  } catch (err) {
    return next(err);
  }
}
