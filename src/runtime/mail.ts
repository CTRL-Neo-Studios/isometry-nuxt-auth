import { createTransport } from "nodemailer";

export function createMailer(smtpUrl: string, from: string) {
	if (!URL.canParse(smtpUrl) || !from.trim()) {
		throw new Error(
			"[isometry] Set NUXT_ISOMETRY_SMTP_URL and isometry.mail.from for verification and password recovery.",
		);
	}
	const url = new URL(smtpUrl);
	if (!url.hostname || !["smtp:", "smtps:"].includes(url.protocol)) {
		throw new Error("[isometry] Use an smtp:// or smtps:// transport.");
	}
	const secure = url.protocol === "smtps:";
	const host = url.hostname.replace(/^\[|\]$/g, "");
	const transport = createTransport({
		host,
		port: Number(url.port) || (secure ? 465 : 587),
		secure,
		requireTLS: !secure && !["localhost", "127.0.0.1", "::1"].includes(host),
		auth: url.username
			? { user: decodeURIComponent(url.username), pass: decodeURIComponent(url.password) }
			: undefined,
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
