
export const smtpConfig = {
    host: 'smtp.hostinger.com',
    port: 587,
    secure: false, // true for 465, false for other ports
    auth: {
        user: 'donotreply@iot3sixty.com',
        pass: 'TAfji359dkXEl!F4',
    },
    from: `No Reply <${'donotreply@iot3sixty.com'}>`,
};
