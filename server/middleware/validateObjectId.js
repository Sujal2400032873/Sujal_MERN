import mongoose from 'mongoose';

/**
 * Validates that req.params.id is a well-formed MongoDB ObjectId.
 */
const validateObjectId = (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid resource identifier format',
      errors: [`'${id}' is not a valid MongoDB ObjectId`],
    });
  }
  return next();
};

export default validateObjectId;
