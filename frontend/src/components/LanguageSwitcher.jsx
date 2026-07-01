import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
  };

  return (
    <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1 w-full border border-gray-300">
      <button
        onClick={() => changeLanguage('en')}
        className={`flex-1 px-2 py-2 rounded-md text-xs font-medium transition-all ${
          i18n.language === 'en' 
            ? 'bg-primary text-white shadow-md' 
            : 'text-gray-700 hover:bg-gray-200'
        }`}
      >
        🇬🇧 EN
      </button>
      <button
        onClick={() => changeLanguage('hi')}
        className={`flex-1 px-2 py-2 rounded-md text-xs font-medium transition-all ${
          i18n.language === 'hi' 
            ? 'bg-primary text-white shadow-md' 
            : 'text-gray-700 hover:bg-gray-200'
        }`}
      >
        🇮🇳 हिंदी
      </button>
    </div>
  );
}