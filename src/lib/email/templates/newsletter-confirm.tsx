import { Heading, Text } from "@react-email/components";
import { BRAND, CtaButton, EmailLayout, FONT } from "./_layout";

type Props = { confirmUrl: string };

export function NewsletterConfirmEmail({ confirmUrl }: Props) {
  return (
    <EmailLayout
      preview="Potwierdź zapis do newslettera agentcv · jedno kliknięcie"
      eyebrow="00 / Potwierdź zapis"
    >
      <Heading
        as="h1"
        style={{
          margin: "0 0 14px",
          fontFamily: FONT.SERIF,
          fontWeight: 700,
          fontSize: 30,
          lineHeight: 1.15,
          letterSpacing: "-0.015em",
          color: BRAND.INK,
        }}
      >
        Potwierdź zapis do newslettera
      </Heading>

      <Text
        style={{
          margin: "0 0 18px",
          fontFamily: FONT.BODY,
          fontSize: 15.5,
          lineHeight: 1.65,
          color: BRAND.INK_SOFT,
        }}
      >
        Aby dokończyć zapis i otrzymywać porady o rekrutacji w polskich realiach,
        kliknij przycisk poniżej. Bez tego kroku nic od nas nie dostaniesz —
        szanujemy Twoją skrzynkę i RODO art. 38.
      </Text>

      <div style={{ textAlign: "center", margin: "10px 0 22px" }}>
        <CtaButton href={confirmUrl} label="Potwierdzam zapis" />
      </div>

      <Text
        style={{
          margin: "0 0 12px",
          fontFamily: FONT.BODY,
          fontSize: 13,
          lineHeight: 1.6,
          color: BRAND.INK_MUTED,
          textAlign: "center",
        }}
      >
        Jeśli nie zapisywałeś się — zignoruj tę wiadomość. Nic się nie stanie.
      </Text>

      <Text
        style={{
          margin: 0,
          fontFamily: FONT.MONO,
          fontSize: 11,
          lineHeight: 1.5,
          color: BRAND.INK_MUTED,
          textAlign: "center",
          wordBreak: "break-all",
        }}
      >
        {confirmUrl}
      </Text>
    </EmailLayout>
  );
}

export default NewsletterConfirmEmail;
