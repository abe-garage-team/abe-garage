import { BadRequestError } from '../../../utils/errors/index.js';
import { rejectUnknownQueryFields } from '../../../middleware/validators.js';

function noBody(req, _res, next) {
  if (Number(req.get('Content-Length') || 0) > 0 || req.get('Transfer-Encoding')) {
    return next(new BadRequestError('This request must not include a body'));
  }
  next();
}
export const getDashboardValidation = [noBody, rejectUnknownQueryFields([])];
