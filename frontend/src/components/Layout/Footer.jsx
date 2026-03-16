const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white border-t border-gray-200 mt-auto">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="flex flex-col md:flex-row justify-between items-center">
          <div className="mb-4 md:mb-0">
            <div className="flex items-center space-x-2 mb-2">
              <div className="bg-blue-600 p-2 rounded">
                <span className="text-white text-lg font-bold">SK</span>
              </div>
              <span className="text-lg font-bold text-gray-900">Smart Knowledge</span>
            </div>
            <p className="text-sm text-gray-600">
              © {currentYear} Smart Knowledge Repository. All rights reserved.
            </p>
          </div>
          <div className="flex space-x-6">
            <a href="#" className="text-sm text-gray-600 hover:text-blue-600 transition-colors duration-200">
              About
            </a>
            <a href="#" className="text-sm text-gray-600 hover:text-blue-600 transition-colors duration-200">
              Privacy
            </a>
            <a href="#" className="text-sm text-gray-600 hover:text-blue-600 transition-colors duration-200">
              Terms
            </a>
            <a href="#" className="text-sm text-gray-600 hover:text-blue-600 transition-colors duration-200">
              Contact
            </a>
          </div>
        </div>
        <div className="mt-6 pt-6 border-t border-gray-200 text-center">
          <p className="text-xs text-gray-500">Powered by AI • Built with ❤️ using React & Node.js</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
