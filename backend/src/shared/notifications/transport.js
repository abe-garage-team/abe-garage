import nodemailer from 'nodemailer';
import { buildSmtpOptions } from './mail-config.js';

export function createMailTransport() {
  return nodemailer.createTransport(buildSmtpOptions());
}
