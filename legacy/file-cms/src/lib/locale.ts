export const adminEnglish = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('lang') === 'en'
export const adminText = (chinese: string, english: string) => adminEnglish() ? english : chinese
