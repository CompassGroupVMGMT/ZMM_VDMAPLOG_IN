jQuery.sap.require("sap.ca.ui.dialog.factory");
jQuery.sap.declare("ZMM_VENDORAPP_IN_REP.util.Formatter");

ZMM_VENDORAPP_IN_REP.util.Formatter = (function() {
	return {
		_generateRandomKey: function(length) {
			var randomChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
			var result = '';
			for (var i = 0; i < length; i++) {
				result += randomChars.charAt(Math.floor(Math.random() * randomChars.length));
			}
			return result;
		}
	};
}());