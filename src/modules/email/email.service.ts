import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { smtpConfig } from '../../common/smtp_config';

@Injectable()
export class EmailService {
    private transporter;

    constructor() {
        this.transporter = nodemailer.createTransport({
            host: smtpConfig.host,
            port: smtpConfig.port,
            secure: smtpConfig.secure,
            auth: {
                user: smtpConfig.auth.user,
                pass: smtpConfig.auth.pass,
            },
        });
    }

    private async sendMail(to: string, subject: string, html: string) {
        const mailOptions = {
            from: smtpConfig.from,
            to: to,
            subject: subject,
            html: html,
        };

        try {
            await this.transporter.sendMail(mailOptions);
            console.log(`Email sent to ${to}`);
        } catch (error) {
            console.error(`Failed to send email to ${to}:`, error);
        }
    }

    async sendInvitationEmail(
        email: string,
        boardName: string,
        inviterName: string,
        // link: string, // Implicitly to dashboard board view if user exists, just generic CTA
    ) {
        const subject = `You’ve been added to a board on WorkNezt`;
        const link = `http://localhost:5173/dashboard`; // Direct to dashboard
        const html = `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>You've been added to a board!</h2>
        <p>Hello,</p>
        <p><strong>${inviterName}</strong> has added you to the board <strong>"${boardName}"</strong> on WorkNezt.</p>
        <p>Click the link below to view the board:</p>
        <p>
            <a href="${link}" style="background-color: #9333ea; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Open WorkNezt</a>
        </p>
        <p>Best regards,<br>The WorkNezt Team</p>
      </div>
    `;
        await this.sendMail(email, subject, html);
    }

    async sendRegistrationEmail(
        email: string,
        boardName: string,
        inviterName: string,
        token: string
    ) {
        console.log('Sending registration email to', email, token, inviterName, boardName);
        const subject = `You’re invited to WorkNezt – Complete Registration`;
        // Point to registration page with token and email
        const link = `http://localhost:5173/auth/register?email=${encodeURIComponent(email)}&token=${token}`;

        const html = `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>You've been invited to WorkNezt!</h2>
        <p>Hello,</p>
        <p><strong>${inviterName}</strong> has invited you to join the board <strong>"${boardName}"</strong>.</p>
        <p>To access the board and collaborate, please complete your registration by clicking the link below:</p>
        <p>
            <a href="${link}" style="background-color: #9333ea; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Complete Registration</a>
        </p>
        <p>You have been assigned the <strong>MEMBER</strong> role.</p>
        <p>Best regards,<br>The WorkNezt Team</p>
      </div>
    `;
        await this.sendMail(email, subject, html);
    }

    async sendWelcomeEmail(email: string, name: string) {
        const subject = `Welcome to WorkNezt, ${name}!`;
        const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; padding-bottom: 20px; border-bottom: 1px solid #f0f0f0;">
             <h1 style="color: #9333ea; margin: 0;">WorkNezt</h1>
        </div>
        <div style="padding: 30px 0;">
            <h2 style="color: #1f2937; margin-top: 0;">Welcome Aboard! 🚀</h2>
            <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">Hello <strong>${name}</strong>,</p>
            <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                We are absolutely thrilled to have you join the WorkNezt community! You've taken the first step towards organizing your work and life with clarity and style.
            </p>
            <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                Here is what you can do right now:
            </p>
            <ul style="color: #4b5563; font-size: 16px; line-height: 1.6; padding-left: 20px;">
                <li style="margin-bottom: 10px;">Create your first <strong>Board</strong> to organize tasks.</li>
                <li style="margin-bottom: 10px;">Invite your team or family members to collaborate.</li>
                <li style="margin-bottom: 10px;">Track your progress and celebrate done tasks!</li>
            </ul>
            <div style="text-align: center; margin-top: 30px;">
                <a href="http://localhost:5173/auth/login" style="display: inline-block; background-color: #9333ea; color: white; padding: 12px 24px; font-weight: bold; text-decoration: none; border-radius: 8px; font-size: 16px;">Get Started</a>
            </div>
        </div>
        <div style="text-align: center; padding-top: 20px; border-top: 1px solid #f0f0f0; color: #9ca3af; font-size: 12px;">
            <p>&copy; ${new Date().getFullYear()} WorkNezt. All rights reserved.</p>
            <p>You received this email because you signed up for WorkNezt.</p>
        </div>
      </div>
    `;
        await this.sendMail(email, subject, html);
    }
}
