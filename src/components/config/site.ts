export const siteConfig = {
  url: "https://vairolar.date/",
  // Facebook App ID usado SÓ pelo share-to-stories do Instagram no app Android
  // nativo (atribuição; registro grátis no Meta for Developers). Vem da env
  // VITE_FACEBOOK_APP_ID; vazio no web/PWA (lá o share-to-stories não é usado).
  facebookAppId: import.meta.env.VITE_FACEBOOK_APP_ID ?? "",
  links: {
    github: "https://github.com/kdpenha/vai-rolar",
    instagram: "https://www.instagram.com/kdpenha",
    linkedin: "https://br.linkedin.com/in/kdpenha",
  },
};