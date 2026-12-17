import { createTransport } from "nodemailer";
import { z } from "zod";

export interface MailConfig {
	smtpHost: string;
	smtpPort: number | string;
	smtpSecure: boolean;
	smtpUser: string;
	smtpPassword: string;
	mailFrom: string;
}

export function createMailer(config: MailConfig) {
	const {
		smtpHost: host,
		smtpSecure: secure,
		smtpUser: user,
		smtpPassword: pass,
		mailFrom: from,
	} = config;
	if (!z.union([z.hostname(), z.ipv4(), z.ipv6()]).safeParse(host).success || !from.trim()) {
		throw new Error(
			"[isometry] Set NUXT_ISOMETRY_SMTP_HOST to a hostname or IP and NUXT_ISOMETRY_MAIL_FROM to a sender.",
		);
	}
	if (typeof secure !== "boolean") {
		throw new Error("[isometry] NUXT_ISOMETRY_SMTP_SECURE must be true or false.");
	}
	const port = config.smtpPort === "" ? (secure ? 465 : 587) : Number(config.smtpPort);
	if (!Number.isInteger(port) || port < 1 || port > 65535) {
		throw new Error("[isometry] NUXT_ISOMETRY_SMTP_PORT must be between 1 and 65535.");
	}
	if (Boolean(user) !== Boolean(pass)) {
		throw new Error(
			"[isometry] Set both NUXT_ISOMETRY_SMTP_USER and NUXT_ISOMETRY_SMTP_PASSWORD or leave both empty.",
		);
	}
	const transport = createTransport({
		host,
		port,
		secure,
		requireTLS: !secure && !["localhost", "127.0.0.1", "::1"].includes(host),
		auth: user ? { user, pass } : undefined,
	});

	return (to: string, subject: string, link: string) => {
		// Don't expose SMTP latency or rejected recipients through anonymous auth responses.
		void transport
			.sendMail({
				from,
				to,
				subject,
				text: `${subject}:\n\n${link}\n\nIf you did not request this, ignore this message.`,
			})
			.catch(() => {
				console.error(
					"[isometry] Authentication email delivery failed. Check the SMTP relay.",
				);
			});
	};
}
