jQuery.sap.require("sap.ca.ui.dialog.factory");
jQuery.sap.declare("ZMM_VENDORAPP_IN_REP.util.UIHelper");
jQuery.sap.require("ZMM_VENDORAPP_IN_REP.controls.SecondaryMultiComboBox");

ZMM_VENDORAPP_IN_REP.util.UIHelper = (function() {
	var _cntrlrInst = null;
	var _isChangeAction = false;
	return {
		getConstants: function(variable) {
			switch (variable) {
				case "language2": //1 Character language
					let _language2 = sap.ui.getCore().getConfiguration().getLanguage().split("-")[0].toUpperCase();
					return _language2;
					break;
				case 'dateFormat':
					let _userDateFormat = sap.ui.getCore().getConfiguration().getFormatSettings().getDatePattern("medium");
					return _userDateFormat && _userDateFormat !== undefined && _userDateFormat !== "" ? _userDateFormat.toUpperCase() : 'YYYY.MM.DD';
					break;
			}
		},
		_checkSingleByte: function (string) {
			let _byteLen = 0;
			let _isDoubleBytePresent = false;
			for (let i = 0; i < string.length; i++) {
				let c = string.charCodeAt(i);
				let _lengthByte = c < (1 << 7) ? 1 : c < (1 << 11) ? 2 : c < (1 << 16) ? 3 : c < (1 << 21) ? 4 : c < (1 << 26) ? 5 : c < (1 << 31) ?
					6 : NaN;
				if(_lengthByte>1){
					_isDoubleBytePresent = true;
				}	
			}
			return _isDoubleBytePresent;
		},
		_isFileNameValid: function(fileName) {
			let isValid = true;
			let _fileNameLength = fileName.length;
			let _allowedLength = 100;
			if (this.getConstants("language2") === 'JA') {
				isValid = _fileNameLength <= Math.round(_allowedLength / 2) ? true : false;
			} else {
				isValid = _fileNameLength <= _allowedLength ? true : false;
			}
			return isValid;
		},
		_isFileSpecialCharacters: function(fileName) {
			//return !/[~`!@#$%\^&*+=\-\[\]\\';,/{}|\\":<>\?]/g.test(fileName);	
			return !/[~`!@#$%\^&*+=\[\]\\';,/{}|\\":<>\?]/g.test(fileName);
		},
		setControllerInstance: function(oControllerInst) {
			_cntrlrInst = oControllerInst;
		},
		getControllerInstance: function() {
			return _cntrlrInst;
		},
		setIsChangeAction: function(oStatus) {
			_isChangeAction = oStatus;
		},
		getIsChangeAction: function() {
			return _isChangeAction;
		},
		isJSONString: function(str) {
			try {
				JSON.parse(str);
			} catch (e) {
				return false;
			}
			return true;
		},
		isValidUrl: function(_string) {
			let _urlString;
			try {
				_urlString = new URL(_string);
			} catch (_) {
				return false;
			}
			return _urlString.protocol === "file:";
		},
		getChunks: function(str, size) {
			const numChunks = Math.ceil(str.length / size)
			const chunks = new Array(numChunks)

			for (let i = 0, o = 0; i < numChunks; ++i, o += size) {
				chunks[i] = str.substr(o, size)
			}

			return chunks
		},
		padWithZeros: function(str, length) {
			var my_string = '' + str;
			while (my_string.length < length) {
				my_string = '0' + my_string;
			}
			return my_string;
		},
		getDataInViewType: function(length, isMultiple) {
			switch (length) {
				case 0:
					return 'Input';
					break;
				case 1:
					if (isMultiple) {
						return 'MultiSelect';
						break;
					} else {
						return 'Select';
						break;
					}
					// return 'Select';
					// break;
				case 2:
					if (isMultiple) {
						return 'MultiSelect';
						break;
					} else {
						return 'Select';
						break;
					}
				default:
					if (isMultiple) {
						return 'MultiSelect';
						break;
					} else {
						return 'Select';
						break;
					}
			}
		},
		getRequestType: function(isNewArticle, isPriceUpdate, isImageUpdate) {
			let _requestType = '1';
			if (isNewArticle && !isPriceUpdate && !isImageUpdate) {
				_requestType = '1'; //New Article
			} else if (!isNewArticle && isPriceUpdate && !isImageUpdate) {
				_requestType = '2'; // Price Update
			} else if (!isNewArticle && isPriceUpdate && isImageUpdate) {
				_requestType = '3'; // Image Update
			}
			return _requestType;
		},
		getDataInWhichPanel: function(key) {
			let _key = key.toString().toLowerCase();
			if (_key.indexOf("allergen") !== -1) {
				return "Allergen Details";
			} else if (_key.indexOf("stock") !== -1) {
				return "Stock Information";
			} else if (_key.indexOf("origin") !== -1) {
				return "Origin";
			} else {
				return "Basic Details"
			}
		},
		_getSearchFilterTag: function(fieldName, value, isAndOperation) {
			if (value.indexOf("*") === -1 || value.indexOf("*") > 1) {
				if(isAndOperation){
					return encodeURIComponent(' and substringof(\'' + value.replace(/\*/g, "") + '\',' + fieldName + ')');
				}
				else{
					return encodeURIComponent(' or substringof(\'' + value.replace(/\*/g, "") + '\',' + fieldName + ')');
				}
			} else {
				if(isAndOperation){
					return encodeURIComponent(' and startswith(' + fieldName + ',\'' + value.replace(/\*/g, "") + '\')');
				}
				else{
					return encodeURIComponent(' or startswith(' + fieldName + ',\'' + value.replace(/\*/g, "") + '\')');
				}
				
			}
		},
		errorDialog: function(messages) {

			var _errorTxt = "";
			var _firstMsgTxtLine = "";
			var _detailmsg = "";
			var oSettings = "";

			if (typeof messages === "string") {
				oSettings = {
					message: messages,
					type: sap.ca.ui.message.Type.ERROR
				};
			} else if (messages instanceof Array) {

				for (var i = 0; i < messages.length; i++) {
					_errorTxt = "";
					if (typeof messages[i] === "string") {
						_errorTxt = messages[i];
					} else if (typeof messages[i] === "object") {
						_errorTxt = messages[i].value;
					}
					_errorTxt.trim();
					if (_errorTxt !== "") {
						if (i === 0) {
							_firstMsgTxtLine = _errorTxt;
						} else {
							_detailmsg = _detailmsg + _errorTxt + "\n";
						}
					}
				}

				if (_detailmsg == "") { // do not show any details if none are there
					oSettings = {
						message: _firstMsgTxtLine,
						type: sap.ca.ui.message.Type.ERROR
					};
				} else {
					oSettings = {
						message: _firstMsgTxtLine,
						details: _detailmsg,
						type: sap.ca.ui.message.Type.ERROR
					};
				}

			}
			sap.ca.ui.message.showMessageBox(oSettings);
		},
		ignoreKeys: function() {
			return ['toString', 'toLocaleString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable', 'constructor'];
		},
		_validateKeyCode: function(keyCode) {
			if (keyCode >= 48 && keyCode <= 90) {
				return true;
			} else {
				return false;
			}
		},
		keyValuePairs: function(object) {
			var array = [];
			for (var key in object) {
				if (this.ignoreKeys().indexOf(key) < 0) {
					var value = object[key],
						float = parseFloat(value);

					array.push({
						key: key,
						value: value || ''
					});
				}
			}
			return array;
		},
		generateURLMultiSearch: function(collection, array, paramKey, expandEntities, isExpand) {
			let url = collection;
			if (array.length > 0) {
				url += '?$filter=';
				array.forEach(function(filter, index) {
					if (index > 0) {
						url += encodeURIComponent(' or ');
					}
					url += paramKey + encodeURIComponent(" eq '" + array[index]) + "'";
				});
			}
			if (isExpand) {
				url += '&$expand=';
				let _expandedEntities = expandEntities.toString();
				url += _expandedEntities;
			}
			return url;
		},
		generateURL: function(collection, params, filters, isPost, isDateAlso, expandEntities, isExpand, isValue) {
			let url = collection;
			if (!isPost && params) params = this.keyValuePairs(params);
			if (!isPost && filters) filters = this.keyValuePairs(filters);
			if (!isPost && params) {
				url += '(';
				params.forEach(function(param, index) {
					if (index > 0) {
						url += ',';
					}
					if (param.key.indexOf('Time') != -1) {
						if (isDateAlso) {
							url += param.key + "=datetime'" + encodeURIComponent(param.value) + "'";
						} else {
							url += param.key + "='" + encodeURIComponent(param.value) + "'";
						}
					} else {
						url += param.key + "='" + encodeURIComponent(param.value) + "'";
					}
				});
				url += ')';
			}
			if (!isPost && filters) {
				url += '?$filter=';
				filters.forEach(function(filter, index) {
					if (index > 0) {
						url += encodeURIComponent(' and ');
					}
					if (filter.key.indexOf('date') != -1) {
						if (isDateAlso) {
							url += filter.key + encodeURIComponent(" eq datetime'" + filter.value) + "'";
						} else {
							url += filter.key + encodeURIComponent(" eq '" + filter.value) + "'";
						}
					} else {
						url += filter.key + encodeURIComponent(" eq '" + filter.value) + "'";
					}

				});
			}
			if (isExpand) {
				url += '&$expand=';
				let _expandedEntities = expandEntities.toString();
				url += _expandedEntities;
			}
			if (isValue) {
				url += '/$value';
			}
			return url;
		},
		generateURLORValue: function(collection, params, filters, isPost, isDateAlso, expandEntities, isExpand, isValue, isOr) {
			let url = collection;
			if (!isPost && params) params = this.keyValuePairs(params);
			if (!isPost && filters) filters = this.keyValuePairs(filters);
			if (!isPost && params) {
				url += '(';
				params.forEach(function(param, index) {
					if (index > 0) {
						url += ',';
					}
					if (param.key.indexOf('Time') != -1) {
						if (isDateAlso) {
							url += param.key + "=datetime'" + encodeURIComponent(param.value) + "'";
						} else {
							url += param.key + "='" + encodeURIComponent(param.value) + "'";
						}
					} else {
						url += param.key + "='" + encodeURIComponent(param.value) + "'";
					}
				});
				url += ')';
			}
			if (!isPost && filters) {
				url += '?$filter=';
				filters.forEach(function(filter, index) {
					if (index > 0) {
						if(isOr){
							url += encodeURIComponent(' or ');
						}
						else{
							url += encodeURIComponent(' and ');
						}
					}
					if (filter.key.indexOf('date') != -1) {
						if (isDateAlso) {
							url += filter.key + encodeURIComponent(" eq datetime'" + filter.value) + "'";
						} else {
							url += filter.key + encodeURIComponent(" eq '" + filter.value) + "'";
						}
					} else {
						url += filter.key + encodeURIComponent(" eq '" + filter.value) + "'";
					}

				});
			}
			if (isExpand) {
				url += '&$expand=';
				let _expandedEntities = expandEntities.toString();
				url += _expandedEntities;
			}
			if (isValue) {
				url += '/$value';
			}
			return url;
		},
		_generateFormElement: function(templateType, templateData, modelKeyName, fieldDescription, isDisplay, isRequired, inputType,
			inputLength) {
			let that = this;
			let _formElement = new sap.ui.layout.form.FormElement({
				label: new sap.m.Label({
					text: fieldDescription,
					design: "Standard",
					width: "100%",
					required: isRequired,
					textAlign: "Begin",
					textDirection: "Inherit",
					visible: true,
					wrapping: true
				}).addStyleClass("blackLabel")
			});
			switch (templateType) {
				case "MultiSelect":
					let multiSelectModel = new sap.ui.model.json.JSONModel();
					multiSelectModel.setData(templateData);
					multiSelectModel.setSizeLimit(templateData.length);
					let _oMultiSelect = new ZMM_VENDORAPP_IN_REP.controls.SecondaryMultiComboBox({
						selectedKeys: "{createCatalogItemModel>/" + modelKeyName + "}",
						enabled: "{createCatalogItemModel>/" + modelKeyName + "enabled}",
					});
					var _oMultiItemTemplate = new sap.ui.core.ListItem({
						key: "{code}",
						text: "{description}",
						additionalText: "{code}",
					});

					_oMultiSelect.setModel(multiSelectModel);
					_oMultiSelect.bindAggregation("items", "/", _oMultiItemTemplate);
					_formElement.addField(_oMultiSelect);
					break;
				case "Select":
					//_formElement.addField(oField)
					let model = new sap.ui.model.json.JSONModel();
					//For Non Food Allergens

					_.forEach(templateData, function(_data) {
						_data.isItemEnabled = !_data.isOnlyNonFood;
					});

					model.setData(templateData);
					model.setSizeLimit(templateData.length);

					let _oSelect = new sap.m.Select({
						forceSelection: false,
						//enabled: !isDisplay,
						showSecondaryValues: true,
						//enabled: "{createCatalogItemModel>/isNewArticle}",
						enabled: "{createCatalogItemModel>/" + modelKeyName + "enabled}",
						selectedKey: "{createCatalogItemModel>/" + modelKeyName + "}",
					});
					var _oItemTemplate = new sap.ui.core.ListItem({
						key: "{code}",
						text: "{description}",
						additionalText: "{code}",
						enabled: "{isItemEnabled}" //For Non Food Allergens
					});

					_oSelect.setModel(model);
					_oSelect.bindAggregation("items", "/", _oItemTemplate);
					_oSelect.addStyleClass("customSelectClass");
					_formElement.addField(_oSelect);
					break;
				case "Input":
					let _oInput = new sap.m.Input({
						value: "{createCatalogItemModel>/" + modelKeyName + "}",
						type: inputType,
						//editable: "{createCatalogItemModel>/isNewArticle}",
						editable: "{createCatalogItemModel>/" + modelKeyName + "enabled}",

						//editable: !isDisplay
					});
					inputLength = that.getConstants("language2") === 'JA' ? Math.round(inputLength / 2) : inputLength;
					_oInput.setMaxLength(inputLength);
					if (inputType === 'Number') {
						_oInput.attachBrowserEvent("keypress", function(oEvent) {
							let _charCode = (oEvent.which) ? oEvent.which : oEvent.keyCode;
							if (_charCode != 46 && _charCode > 31 && (_charCode < 48 || _charCode > 57)) {
								oEvent.preventDefault();
							}
						});
					}
					_formElement.addField(_oInput);
					break;
				case "Checkbox":
					let _oCheckBox = new sap.m.CheckBox({
						selected: "{createCatalogItemModel>/" + modelKeyName + "}",
						//editable: !isDisplay
						editable: "{createCatalogItemModel>/isNewArticle}"
					});
					_formElement.addField(_oCheckBox);
					break;
			}
			return _formElement;
		},
		_generateForm: function(numberOfColumns, data, isDisplay) {
			let that = this;
			//console.log(data);
			let _responsiveGridLayout = new sap.ui.layout.form.ResponsiveGridLayout({
				adjustLabelSpan: false,
				columnsL: data.length >= Number(numberOfColumns) ? Number(numberOfColumns) : data.length,
				labelSpanL: numberOfColumns == 3 ? 6 : 3,
				columnsM: 1,
				labelSpanM: 2,
				labelSpanS: 12
			});
			let _form = new sap.ui.layout.form.Form({
				width: "100%",
				editable: true,
				visible: true,
				layout: _responsiveGridLayout
			});
			let _splitArrays = data;
			if (data.length >= Number(numberOfColumns)) {
				_splitArrays = _.chunk(data, Math.ceil(data.length / Number(numberOfColumns)));
			}
			console.log("Split Arrays");
			console.log(_splitArrays);
			if (_splitArrays.length > 1) {
				_.forEach(_splitArrays, function(splitArray) {
					let formContainer = new sap.ui.layout.form.FormContainer({});
					_.forEach(splitArray, function(splitArrayObject) {

						let _formElement = that._generateFormElement(splitArrayObject.type,
							splitArrayObject.dataValues,
							splitArrayObject.attributeKey,
							splitArrayObject.attributeText,
							isDisplay,
							splitArrayObject.isRequired,
							splitArrayObject.inputType,
							splitArrayObject.dataLength);
						formContainer.addFormElement(_formElement);
					});
					_form.addFormContainer(formContainer);
				});
			} else {
				_.forEach(_splitArrays, function(splitArrayObject) {
					let formContainer = new sap.ui.layout.form.FormContainer({});
					let _formElement = that._generateFormElement(splitArrayObject.type,
						splitArrayObject.dataValues,
						splitArrayObject.attributeKey,
						splitArrayObject.attributeText,
						isDisplay,
						splitArrayObject.isRequired,
						splitArrayObject.inputType,
						splitArrayObject.dataLength);
					formContainer.addFormElement(_formElement);
					_form.addFormContainer(formContainer);
				});
			}

			return _form;
		},
		_validateRequestTabWise: function(_dataObj, i18nModel, attributesModel, _tabKey) {
			let that = this;
			let _validateMandatoryProps = [{
				"key": "articleType",
				"msg": "lblArticleType",
				"isi18n": true,
				"isCNMandatory": true,
				"tabKey": "GENERAL"
			}, {
				"key": "articleDescription",
				"msg": "lblCompassArticleDescription",
				"isi18n": true,
				"isCNMandatory": true,
				"tabKey": "GENERAL"
			}, {
				"key": "level1Code",
				"msg": "lblL1",
				"isi18n": true,
				"isCNMandatory": true,
				"tabKey": "GENERAL"
			}, {
				"key": "level2Code",
				"msg": "lblL2",
				"isi18n": true,
				"isCNMandatory": true,
				"tabKey": "GENERAL"
			}, {
				"key": "level3Code",
				"msg": "lblL3",
				"isi18n": true,
				"isCNMandatory": true,
				"tabKey": "GENERAL"
			}, {
				"key": "level4Code",
				"msg": "lblL4",
				"isi18n": true,
				"isCNMandatory": true,
				"tabKey": "GENERAL"
			}, {
				"key": "storageCondition",
				"msg": "lblStorageCondition",
				"isCNMandatory": false,
				"isi18n": true,
				"tabKey": "GENERAL"
			}, {
				"key": "baseUOM",
				"msg": "lblBaseUnitOfMeasure",
				"isi18n": true,
				"isCNMandatory": true,
				"tabKey": "GENERAL"
			}, {
				"key": "validFrom",
				"msg": "lblValidFrom",
				"isi18n": true,
				"isCNMandatory": true,
				"tabKey": "PRICING"
			}, {
				"key": "validTo",
				"msg": "lblValidTo",
				"isi18n": true,
				"isCNMandatory": true,
				"tabKey": "PRICING"
			}, {
				"key": "offVendorPrice",
				"msg": "lblOffVendorPrice",
				"isi18n": true,
				"isCNMandatory": true,
				"tabKey": "PRICING"
			}, {
				"key": "taxPercentage",
				"msg": "lblTax",
				"isi18n": true,
				"isCNMandatory": true,
				"tabKey": "PRICING"
			}];

			let _mandatoryAttributes = _dataObj["level2Code"] === 'CF' || _dataObj["level2Code"] === undefined ? _.filter(attributesModel.getData(), {
				'isRequired': true,
				'isVendorVisible': true
			}) : _.filter(attributesModel.getData(), {
				'isRequiredNonFood': true,
				'isVendorVisible': true
			});

			// let _mandatoryAttributes = _.filter(attributesModel.getData(), {
			// 	'isRequired': true,
			// 	'isVendorVisible': true
			// });
			_.forEach(_mandatoryAttributes, function(attribute) {
				_validateMandatoryProps.push({
					"key": attribute["attributeKey"],
					"msg": attribute["attributeText"],
					"isi18n": false,
					"isCNMandatory": attribute["isRequiredNonFood"],
					"tabKey": "ATTRIBUTES"
				});
			});
			let _msg = [];
			// let _validityCheck = _.filter(_validateMandatoryProps, {
			// 	"tabKey": _tabKey
			// });

			let _validityCheck = _dataObj["level2Code"] === 'CF' || _dataObj["level2Code"] === undefined ? _.filter(_validateMandatoryProps, {
				"tabKey": _tabKey,
			}) : _.filter(_validateMandatoryProps, {
				"tabKey": _tabKey,
				"isCNMandatory": true
			});

			_.forEach(_validityCheck, function(mandatoryProps) {
				if (_.has(_dataObj, mandatoryProps.key) && !_.isEmpty(_dataObj[mandatoryProps.key].toString())) {
					//Checking if field is number
					//if (Number(_dataObj[mandatoryProps.key]) !== 'Nan' && Number(_dataObj[mandatoryProps.key]) === 0)
					if (Number(_dataObj[mandatoryProps.key]) !== 'Nan' && Number(_dataObj[mandatoryProps.key]) === 0) {
						if (mandatoryProps.key !== 'offVendorPrice') {
							_msg.push(i18nModel.getResourceBundle().getText("warningZero", i18nModel.getResourceBundle().getText("lblOffVendorPrice")));
						}
					} else {
						//debugger;
					}
				} else {
					if (mandatoryProps.isi18n) {
						_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
					} else {
						_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", mandatoryProps.msg));
					}
				}
			});

			//BOC:Single Byte Change
			if (_tabKey === "ATTRIBUTES") {
				let _singleByteAttributes = _.filter(attributesModel.getData(), {
					"isOnlySingleByte": true
				});
				_.forEach(_singleByteAttributes, function(singleByteAttribute) {
					if (_.has(_dataObj, singleByteAttribute.attributeKey) && !_.isEmpty(_dataObj[singleByteAttribute.attributeKey].toString())) {
						if(that._checkSingleByte(_dataObj[singleByteAttribute.attributeKey])){
							_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", singleByteAttribute.attributeText));
						}
					}
				});
			}
			//EOC:Single Byte Change
			let _dataValidationMsg = this._dataValidation(_dataObj, i18nModel);
			_msg = _msg.concat(_dataValidationMsg);
			let _returnObj = {
				isValid: _msg.length === 0,
				message: _msg.join('\r\n')
			}
			return _returnObj;
		},
		_validateRequestPriceUpdate: function(_dataObj, i18nModel, unitOfMeasureModel) {
			let that = this;
			let _validateMandatoryProps = [{
				"key": "articleCode",
				"altKey": "oldArticleCode",
				"msg": "lblArticleCode",
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "validFrom",
				"altKey": "validFrom",
				"msg": "lblValidFrom",
				"isi18n": true,
				"isDate": true,
				"isPrice": false
			}, {
				"key": "validTo",
				"altKey": "validTo",
				"msg": "lblValidTo",
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "offVendorPrice",
				"altKey": "offVendorPrice",
				"msg": "lblOffVendorPrice",
				"isi18n": true,
				"isDate": false,
				"isPrice": true
			}, {
				"key": "taxPercentage",
				"altKey": "taxPercentage",
				"msg": "lblTax",
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}];
			let _msg = [];
			_.forEach(_validateMandatoryProps, function(mandatoryProps) {
				if (_.has(_dataObj, mandatoryProps.altKey) && !_.isEmpty(_dataObj[mandatoryProps.altKey].toString())) {
					if (mandatoryProps.isPrice) {
						if (!_.isInteger(Number(_dataObj[mandatoryProps.key]))) {
							_msg.push(i18nModel.getResourceBundle().getText("validationIncorrectFormat", i18nModel.getResourceBundle().getText(
								mandatoryProps.msg)));
						}
					}
					if (mandatoryProps.isDate) {
						// if (!moment(_dataObj[mandatoryProps.key], "YYYY.MM.DD", true).isValid()) {
						// 	_msg.push(i18nModel.getResourceBundle().getText("validationFormat", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
						// }
						if (!moment(_dataObj[mandatoryProps.key], that.getConstants("dateFormat"), true).isValid()) {
							// this.getView().getModel("i18n").getResourceBundle().getText("asnQuantityError", [
							// 	oData.PoNumber,
							// 	oData.PoItem
							// ])
							//_msg.push(i18nModel.getResourceBundle().getText("validationFormat", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));

							_msg.push(i18nModel.getResourceBundle().getText("validationFormat", [i18nModel.getResourceBundle().getText(mandatoryProps.msg),
								that.getConstants('dateFormat')
							]));

						}
					}
				} else {
					if (_.has(_dataObj, mandatoryProps.key) && !_.isEmpty(_dataObj[mandatoryProps.key].toString())) {

					} else {
						if (mandatoryProps.isi18n) {
							_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
						}
					}

				}
				if (_.has(_dataObj, mandatoryProps.key) && !_.isEmpty(_dataObj[mandatoryProps.key].toString())) {
					if (mandatoryProps.isPrice) {
						if (!_.isInteger(Number(_dataObj[mandatoryProps.key]))) {
							_msg.push(i18nModel.getResourceBundle().getText("validationIncorrectFormat", i18nModel.getResourceBundle().getText(
								mandatoryProps.msg)));
						}
					}
					if (mandatoryProps.isDate) {
						// if (!moment(_dataObj[mandatoryProps.key], "YYYY.MM.DD", true).isValid()) {
						// 	_msg.push(i18nModel.getResourceBundle().getText("validationFormat", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
						// }

						if (!moment(_dataObj[mandatoryProps.key], that.getConstants("dateFormat"), true).isValid()) {
							//_msg.push(i18nModel.getResourceBundle().getText("validationFormat", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));

							_msg.push(i18nModel.getResourceBundle().getText("validationFormat", [i18nModel.getResourceBundle().getText(mandatoryProps.msg),
								that.getConstants('dateFormat')
							]));
						}
					}
				} else {
					if (_.has(_dataObj, mandatoryProps.altKey) && !_.isEmpty(_dataObj[mandatoryProps.altKey].toString())) {
						if (mandatoryProps.isPrice) {
							if (!_.isInteger(Number(_dataObj[mandatoryProps.key]))) {
								_msg.push(i18nModel.getResourceBundle().getText("validationIncorrectFormat", i18nModel.getResourceBundle().getText(
									mandatoryProps.msg)));
							}
						}
						if (mandatoryProps.isDate) {
							// if (!moment(_dataObj[mandatoryProps.key], "YYYY.MM.DD", true).isValid()) {
							// 	_msg.push(i18nModel.getResourceBundle().getText("validationFormat", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
							// }
							if (!moment(_dataObj[mandatoryProps.key], that.getConstants("dateFormat"), true).isValid()) {
								//_msg.push(i18nModel.getResourceBundle().getText("validationFormat", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
								_msg.push(i18nModel.getResourceBundle().getText("validationFormat", [
									i18nModel.getResourceBundle().getText(mandatoryProps.msg),
									that.getConstants('dateFormat')
								]));
							}
						}
					} else {
						if (mandatoryProps.isi18n) {
							_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
						} else {
							_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", mandatoryProps.msg));
						}
					}

				}
			});

			//Changes to check the Base UOM
			if (!_.find(unitOfMeasureModel.getData(), {
					'code': _dataObj["baseUOM"]
				})) {
				_msg.push(i18nModel.getResourceBundle().getText("validationMissingUOM", _dataObj["articleCode"]));
			}

			let _dataValidationMsg = this._dataValidation(_dataObj, i18nModel);
			_msg = _msg.concat(_dataValidationMsg);
			_msg = _.uniq(_msg);
			let _returnObj = {
				isValid: _msg.length === 0,
				message: _msg.join('\r\n')
			}

			return _returnObj;
		},
		_validateRequest: function(_dataObj, i18nModel, attributesModel) {
			let that = this;
			let _validateMandatoryProps = [{
				"key": "articleType",
				"msg": "lblArticleType",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "articleDescription",
				"msg": "lblCompassArticleDescription",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "level1Code",
				"msg": "lblL1",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "level2Code",
				"msg": "lblL2",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "level3Code",
				"msg": "lblL3",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "level4Code",
				"msg": "lblL4",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "storageCondition",
				"msg": "lblStorageCondition",
				"isCNMandatory": false,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "baseUOM",
				"msg": "lblBaseUnitOfMeasure",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "validFrom",
				"msg": "lblValidFrom",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": true,
				"isPrice": false
			}, {
				"key": "validTo",
				"msg": "lblValidTo",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": true,
				"isPrice": false
			}, {
				"key": "offVendorPrice",
				"msg": "lblOffVendorPrice",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": false,
				"isPrice": true
			}, {
				"key": "taxPercentage",
				"msg": "lblTax",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "contractPrice",
				"msg": "lblContractPrice",
				"isCNMandatory": true,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}];

			/*Begin of Changes for Numeric Fields Validation 27.07.2022*/
			let _validateNumericProps = [{
				"key": "minimumQuantity",
				"msg": "lblMinimumOrderQty",
				"isCNMandatory": false,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "conversionFactor",
				"msg": "lblConversionFactor",
				"isCNMandatory": false,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}, {
				"key": "shelfLife",
				"msg": "lblShelfLife",
				"isCNMandatory": false,
				"isi18n": true,
				"isDate": false,
				"isPrice": false
			}];
			/*End Of Changes for Numeric Fields Validation  27.07.2022*/

			let _msg = [];
			if (_dataObj["articleCode"] === "" || _dataObj["articleCode"] === undefined) {
				// let _mandatoryAttributes = _.filter(attributesModel.getData(), {
				// 	'isRequired': true,
				// 	'isVendorVisible': true
				// });

				let _mandatoryAttributes = _dataObj["level2Code"] === 'CF' || _dataObj["level2Code"] === undefined ? _.filter(attributesModel.getData(), {
					'isRequired': true,
					'isVendorVisible': true
				}) : _.filter(attributesModel.getData(), {
					'isRequiredNonFood': true,
					'isVendorVisible': true
				});

				/*Begin of Changes for non mandatory numeric fiels 27.07.2022*/
				let _numericMandatoryAttributes = _dataObj["level2Code"] === 'CF' || _dataObj["level2Code"] === undefined ? _.filter(attributesModel
					.getData(), {
						'isRequired': true,
						'isVendorVisible': true,
						'dataType': 'NUM'
					}) : _.filter(attributesModel.getData(), {
					'isRequiredNonFood': true,
					'isVendorVisible': true,
					'dataType': 'NUM'
				});
				/*End of Changes for non mandatory numeric fiels 27.07.2022*/
				_.forEach(_mandatoryAttributes, function(attribute) {
					_validateMandatoryProps.push({
						"key": attribute["attributeKey"],
						"msg": attribute["attributeText"],
						"isCNMandatory": attribute["isRequiredNonFood"],
						"isi18n": false,
						"isDate": false,
						"isPrice": false
					});
				});

				_validateMandatoryProps = _dataObj["level2Code"] === 'CN' ? _.filter(_validateMandatoryProps, {
					"isCNMandatory": true
				}) : _validateMandatoryProps;

				_.forEach(_validateMandatoryProps, function(mandatoryProps) {
					if (_.has(_dataObj, mandatoryProps.key) && !_.isEmpty(_dataObj[mandatoryProps.key].toString())) {
						if (mandatoryProps.isPrice) {
							if (!_.isInteger(Number(_dataObj[mandatoryProps.key]))) {
								_msg.push(i18nModel.getResourceBundle().getText("validationIncorrectFormat", i18nModel.getResourceBundle().getText(
									mandatoryProps.msg)));
							}
						}
						if (mandatoryProps.isDate) {
							// if (!moment(_dataObj[mandatoryProps.key], "YYYY.MM.DD", true).isValid()) {
							// 	_msg.push(i18nModel.getResourceBundle().getText("validationFormat", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
							// }

							if (!moment(_dataObj[mandatoryProps.key], that.getConstants("dateFormat"), true).isValid()) {
								//_msg.push(i18nModel.getResourceBundle().getText("validationFormat", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));

								_msg.push(i18nModel.getResourceBundle().getText("validationFormat", [i18nModel.getResourceBundle().getText(mandatoryProps.msg),
									that.getConstants('dateFormat')
								]));
							}
						}
					} else {
						if (mandatoryProps.isi18n) {
							_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
						} else {
							_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", mandatoryProps.msg));
						}

					}
				});

				/*Begin of Changes for non mandatory numeric fiels 27.07.2022*/

				_.forEach(_numericMandatoryAttributes, function(attribute) {
					_validateNumericProps.push({
						"key": attribute["attributeKey"],
						"msg": attribute["attributeText"],
						"isCNMandatory": attribute["isRequiredNonFood"],
						"isi18n": false,
						"isDate": false,
						"isPrice": false
					});
				});

				_.forEach(_validateNumericProps, function(numericProps) {
					if (_.has(_dataObj, numericProps.key) && !_.isEmpty(_dataObj[numericProps.key].toString())) {
						if (_.isNaN(Number(_dataObj[numericProps.key]))) {
							if (numericProps.isi18n) {
								_msg.push(i18nModel.getResourceBundle().getText("validationNumericFormat", i18nModel.getResourceBundle().getText(
									numericProps.msg)));
							} else {
								_msg.push(i18nModel.getResourceBundle().getText("validationNumericFormat", numericProps.msg));
							}
						}
					}
				});
				/*End Changes for non mandatory numeric fiels 27.07.2022*/

			} else {

				_validateMandatoryProps = _dataObj["level2Code"] === 'CN' ? _.filter(_validateMandatoryProps, {
					"isCNMandatory": true
				}) : _validateMandatoryProps;

				_.forEach(_validateMandatoryProps, function(mandatoryProps) {
					if (_.has(_dataObj, mandatoryProps.key) && !_.isEmpty(_dataObj[mandatoryProps.key].toString())) {
						if (mandatoryProps.isPrice) {
							if (!_.isInteger(Number(_dataObj[mandatoryProps.key]))) {
								_msg.push(i18nModel.getResourceBundle().getText("validationIncorrectFormat", i18nModel.getResourceBundle().getText(
									mandatoryProps.msg)));
							}
						}

						if (mandatoryProps.isDate) {
							// if (!moment(_dataObj[mandatoryProps.key], "YYYY.MM.DD", true).isValid()) {
							// 	_msg.push(i18nModel.getResourceBundle().getText("validationFormat", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
							// }

							if (!moment(_dataObj[mandatoryProps.key], that.getConstants("dateFormat"), true).isValid()) {
								//_msg.push(i18nModel.getResourceBundle().getText("validationFormat", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
								_msg.push(i18nModel.getResourceBundle().getText("validationFormat", [i18nModel.getResourceBundle().getText(mandatoryProps.msg),
									that.getConstants('dateFormat')
								]));
							}
						}
					} else {
						if (mandatoryProps.isi18n) {
							_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText(mandatoryProps.msg)));
						} else {
							_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", mandatoryProps.msg));
						}
					}
				});
			}

			let _dataValidationMsg = this._dataValidation(_dataObj, i18nModel);
			_msg = _msg.concat(_dataValidationMsg);
			let _returnObj = {
				isValid: _msg.length === 0,
				message: _msg.join('\r\n')
			}

			return _returnObj;
		},
		_convertValuesFromExcel: function(key, _object, i18nModel) {
			let that = this;
			let oBundle = i18nModel.getResourceBundle();
			switch (key) {
				case 'articleTypeIndex':
					if (_object[key] === "ZJFS") {
						_object["articleType"] = 'ZJFS';
						_object["articleTypeText"] = oBundle.getText("lblFood");
						_object[key] = 0;
					} else {
						_object["articleType"] = 'ZJNS';
						_object["articleTypeText"] = oBundle.getText("lblNonFood");
						_object[key] = 1;
					}
					break;
				case 'validFrom':
					//_object["clearValidFromDate"] = moment(_object[key], "YYYY.MM.DD")._d;
					_object["clearValidFromDate"] = moment(_object[key], that.getConstants("dateFormat"))._d;
					break;
				case 'validTo':
					//_object["clearValidToDate"] = moment(_object[key], "YYYY.MM.DD")._d;
					_object["clearValidToDate"] = moment(_object[key], that.getConstants("dateFormat"))._d;
					break;
			}
			return _object;
		},
		_validateExcelPriceUpdate: function(data, _headerKeyValues, i18nModel, unitOfMeasureModel) {
			let that = this;
			let _validationDataArray = [];
			let _articleDCObject = {};
			let _data = [];
			if (data.length > 1) {
				_data = data;
			} else {
				if (_.isObject(data[0])) {
					_data.push(data[0]);
				}
			}

			//Checking Duplicacy records
			if (_data.length > 0) {
				let _checkArr = [];

				_.forEach(_data, function(_dataRow) {
					let _articleDCObject = {};
					let _keys = Object.keys(_dataRow);
					_.forEach(_keys, function(_key) {
						let _columnKeyObj = _.find(_headerKeyValues, {
							'valueText': _key
						});
						if (_columnKeyObj) {
							_articleDCObject[_columnKeyObj["key"]] = _.isNumber(_dataRow[_key]) ? that.padWithZeros(_dataRow[_key].toString(), 2) :
								_dataRow[_key];
							_articleDCObject = that._convertValuesFromExcel('validFrom', _articleDCObject, i18nModel);
							_articleDCObject = that._convertValuesFromExcel('validTo', _articleDCObject, i18nModel);
						}
					});
					_checkArr.push(_articleDCObject);
				});
				_checkArr = _.orderBy(_checkArr, 'articleCode');
				var result = _.map(_checkArr, function(o, i) {
					var eq = _.find(_checkArr, function(e, ind) {
						if (i > ind) {
							return _.isEqual(
								_.omit(e, ['offVendorPrice', 'clearValidFromDate', 'clearValidToDate', 'taxPercentage', 'taxPercentageText']),
								_.omit(o, ['offVendorPrice', 'clearValidFromDate', 'clearValidToDate', 'taxPercentage', 'taxPercentageText']),
							)
						}
					});
					if (eq) {
						o.isDuplicate = true;
						return o;
					} else {
						return o
					}
				});
				if (_.filter(result, {
						'isDuplicate': true
					}).length > 0) {
					let _isValid = false;
					_.forEach(_.filter(result, {
						'isDuplicate': true
					}), function(_articleDCObject) {
						let _articleNo = _articleDCObject["articleCode"] !== "" && _articleDCObject["articleCode"] !== undefined ? _articleDCObject[
							"articleCode"] : _articleDCObject["oldArticleCode"];
						let _msg = i18nModel.getResourceBundle().getText("validationDuplicateArticle", _articleNo);

						_validationDataArray.push({
							"article": _articleDCObject["articleCode"] !== "" && _articleDCObject["articleCode"] !== undefined ? _articleDCObject[
								"articleCode"] : _articleDCObject["oldArticleCode"],
							"isValid": false,
							"validMessage": _msg
						});
					});

					let _returnObj = {
						isValid: _.filter(_validationDataArray, {
							isValid: false
						}).length === 0,
						message: JSON.stringify(_.filter(_validationDataArray, {
							isValid: false
						}))
					}
					return _returnObj;
				}

				debugger;
			}
			//Checking Duplicacy records
			if (_data.length > 0) {
				_.forEach(_data, function(_dataRow) {
					_articleDCObject = {};
					let _keys = Object.keys(_dataRow);
					_.forEach(_keys, function(_key) {
						let _columnKeyObj = _.find(_headerKeyValues, {
							'valueText': _key
						});
						if (_columnKeyObj) {
							_articleDCObject[_columnKeyObj["key"]] = _.isNumber(_dataRow[_key]) ? that.padWithZeros(_dataRow[_key].toString(), 2) :
								_dataRow[_key];
							_articleDCObject = that._convertValuesFromExcel('validFrom', _articleDCObject, i18nModel);
							_articleDCObject = that._convertValuesFromExcel('validTo', _articleDCObject, i18nModel);
						}

					});
					let _isValid = that._validateRequestPriceUpdate(_articleDCObject, i18nModel, unitOfMeasureModel);
					_validationDataArray.push({
						"article": _articleDCObject["articleCode"] !== "" && _articleDCObject["articleCode"] !== undefined ? _articleDCObject[
							"articleCode"] : _articleDCObject["oldArticleCode"],
						"isValid": _isValid.isValid,
						"validMessage": _isValid.message
					});
				});
			}
			let _returnObj = {
				isValid: _.filter(_validationDataArray, {
					isValid: false
				}).length === 0,
				message: JSON.stringify(_.filter(_validationDataArray, {
					isValid: false
				}))
			}
			return _returnObj;
		},
		_validateExcel: function(data, _headerKeyValues, i18nModel, attributesModel, accountGroup, supplierCode, manufacturerVendorModel) {
			let that = this;
			let _validationDataArray = [];
			let _articleDCObject = {};
			let _data = [];
			if (data.length > 1) {
				_data = data;
			} else {
				if (_.isObject(data[0])) {
					_data.push(data[0]);
				}
			}
			if (_data.length > 0) {
				_.forEach(_data, function(_dataRow) {
					_articleDCObject = {};
					let _keys = Object.keys(_dataRow);
					let attributesData = _.filter(attributesModel.getData(), {
						'isVendorVisible': true
					});
					_.forEach(_keys, function(_key) {
						let _columnKeyObj = _.find(_headerKeyValues, {
							'valueText': _key
						});
						if (_columnKeyObj) {
							if (_.find(attributesData, {
									'attributeKey': _columnKeyObj.key
								}) === undefined) {
								_articleDCObject[_columnKeyObj["key"]] = _.isNumber(_dataRow[_key]) ? that.padWithZeros(_dataRow[_key].toString(), 2) :
									_dataRow[_key];
							} else {
								let _dataObj = _.find(attributesData, {
									'attributeKey': _columnKeyObj.key
								});
								let _dataLength = _.find(attributesData, {
									'attributeKey': _columnKeyObj.key
								}).dataLength;
								_articleDCObject[_columnKeyObj["key"]] = _.isNumber(_dataRow[_key]) ? _dataObj.type === 'Select' ? that.padWithZeros(
										_dataRow[
											_key].toString(), _dataObj.dataLength) : _dataObj.dataType === 'NUM' ? _dataRow[_key] : _dataRow[_key].toString() :
									_dataRow[_key].toString();
							}
						}

					});
					_articleDCObject = that._convertValuesFromExcel('articleTypeIndex', _articleDCObject, i18nModel);
					_articleDCObject = that._convertValuesFromExcel('validFrom', _articleDCObject, i18nModel);
					_articleDCObject = that._convertValuesFromExcel('validTo', _articleDCObject, i18nModel);
					console.log("Excel Validation Object");
					console.log(_articleDCObject);

					let _isValid = that._validateRequest(_articleDCObject, i18nModel, attributesModel);

					//Check if Manufacturere code is correct
					if (_.has(_articleDCObject, "manufacturerVendorCode") && _articleDCObject["manufacturerVendorCode"] !== "") {
						let _isManufacturerObject = _.find(manufacturerVendorModel.getData(), {
							'supplierCode': Number(_articleDCObject["manufacturerVendorCode"]).toString()
						});
						if (!_isManufacturerObject) {
							_isValid.isValid = false;
							if (_isValid.message !== "") {
								_isValid.message = _.concat(_isValid.message, i18nModel.getResourceBundle().getText("validationWrongVendor",
									_articleDCObject["manufacturerVendorCode"])).join('\r\n');
							} else {
								_isValid.message = i18nModel.getResourceBundle().getText("validationWrongVendor", _articleDCObject["manufacturerVendorCode"]);
							}
						}
					}
					//Check if correct contract price is selected
					if (_.has(_articleDCObject, "contractPrice") && _articleDCObject["contractPrice"] !== "") {
						if (_articleDCObject["contractPrice"] === '01' && _articleDCObject["orderingUnit"] === "") {
							_isValid.isValid = false;
							if (_isValid.message !== "") {
								_isValid.message = _.concat(_isValid.message, i18nModel.getResourceBundle().getText("validationPriceLevel",
									i18nModel.getResourceBundle().getText("lblContractPrice"))).join('\r\n');
							} else {
								_isValid.message = i18nModel.getResourceBundle().getText("validationPriceLevel", i18nModel.getResourceBundle().getText(
									"lblContractPrice"));
							}
						}
					}

					//check if vendor code is same as manufacturer code
					if (_.has(_articleDCObject, "manufacturerVendorCode") && _articleDCObject["manufacturerVendorCode"] !== "") {
						let _validationFlagVendor = true;
						if (Number(_articleDCObject["manufacturerVendorCode"]).toString() === supplierCode) {
							_validationFlagVendor = false;
						}
						if (!_validationFlagVendor) {
							_isValid.isValid = false;
							if (_isValid.message !== "") {
								_isValid.message = _.concat(_isValid.message, i18nModel.getResourceBundle().getText("validationVendorCode",
									i18nModel.getResourceBundle().getText("lblManufacturerVendorCode"))).join('\r\n');
							} else {
								_isValid.message = i18nModel.getResourceBundle().getText("validationVendorCode", i18nModel.getResourceBundle().getText(
									"lblManufacturerVendorCode"));
							}
						}
					}

					//Check is inventory classification is correct
					if (_.has(_articleDCObject, "INVENTORY_TYPE_CLASSIFICATION") && _articleDCObject["INVENTORY_TYPE_CLASSIFICATION"] !== "") {
						let _allowedIC = [];
						let _validationFlag = true;
						switch (accountGroup) {
							case "Z010":
							case "Z011":
								_allowedIC = ["1"];
								_validationFlag = _allowedIC.indexOf(_articleDCObject["INVENTORY_TYPE_CLASSIFICATION"].toString()) !== -1;
								break;
							case "Z001":
								_allowedIC = ["2", "3", "4", "5"];
								_validationFlag = _allowedIC.indexOf(_articleDCObject["INVENTORY_TYPE_CLASSIFICATION"].toString()) !== -1;
								break;
						}

						if (!_validationFlag) {
							_isValid.isValid = false;
							if (_isValid.message !== "") {
								_isValid.message = _.concat(_isValid.message, i18nModel.getResourceBundle().getText("validationInventoryClassification",
									i18nModel.getResourceBundle()
									.getText("lblInventoryClassification"))).join('\r\n');
							} else {
								_isValid.message = i18nModel.getResourceBundle().getText("validationInventoryClassification", i18nModel.getResourceBundle().getText(
									"lblInventoryClassification"));
							}
						}
					}

					if (accountGroup === 'Z010') {
						if (_.has(_articleDCObject, 'shelfLife') && _articleDCObject["shelfLife"] === "") {
							_isValid.isValid = false;
							if (_isValid.message !== "") {
								_isValid.message = _.concat(_isValid.message, i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle()
									.getText("lblShelfLife"))).join('\r\n');
							} else {
								_isValid.message = i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText(
									"lblShelfLife"));
							}
						} else if (!_.has(_articleDCObject, 'shelfLife')) {
							_isValid.isValid = false;
							if (_isValid.message !== "") {
								_isValid.message = _.concat(_isValid.message, i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle()
									.getText("lblShelfLife"))).join('\r\n');
							} else {
								_isValid.message = i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText(
									"lblShelfLife"));
							}
						}
					}
					//Check if attachment id given
					/*if (_.has(_articleDCObject, "attachmentId") && _articleDCObject["attachmentId"] !== "") {

					} else {
						_isValid.isValid = false;
						if (_isValid.message !== "") {
							_isValid.message = _.concat(_isValid.message, i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle()
								.getText("lblAttachmentId"))).join('\r\n');
						} else {
							_isValid.message = i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText(
								"lblAttachmentId"));
						}
					}*/
					_validationDataArray.push({
						"article": _articleDCObject["articleDescription"],
						"isValid": _isValid.isValid,
						"validMessage": _isValid.message
					});
				});
			}
			console.log(_validationDataArray);

			let _returnObj = {
				isValid: _.filter(_validationDataArray, {
					isValid: false
				}).length === 0,
				message: JSON.stringify(_.filter(_validationDataArray, {
					isValid: false
				}))
			}
			return _returnObj;
		},
		_dataValidation: function(_dataObj, i18nModel) {
			//Check if base unit and UOM are same
			let _msg = [];
			if (_dataObj["orderingUnit"] && _dataObj["baseUOM"] && (_dataObj["orderingUnit"] !== "" && _dataObj["baseUOM"] !== "")) {
				if (_dataObj["orderingUnit"] === _dataObj["baseUOM"]) {
					_msg.push(i18nModel.getResourceBundle().getText("unitsSameValidation"));
				}
				if (_dataObj["conversionFactor"] === "" || _dataObj["conversionFactor"] === undefined) {
					_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText("lblConversionFactor")));
				}
			}
			if (_dataObj["conversionFactor"] !== "" && _dataObj["conversionFactor"] !== undefined && Number(_dataObj["conversionFactor"]) > 0) {
				if (!_dataObj["orderingUnit"]) {
					_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText("lblOrderingUnit")));
				}
				if (_dataObj["orderingUnit"] && _dataObj["orderingUnit"] === "") {
					_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText("lblOrderingUnit")));
				}
			}
			//Check Date Validity
			if (_dataObj["validTo"] && _dataObj["validFrom"] && (_dataObj["validTo"] !== "" && _dataObj["validFrom"] !== "")) {
				if (_dataObj["clearValidToDate"] && _dataObj["clearValidFromDate"] && (_dataObj["clearValidToDate"] !== "" && _dataObj[
						"clearValidFromDate"] !== "")) {
					if (_dataObj["clearValidToDate"] < _dataObj["clearValidFromDate"]) {
						_msg.push(i18nModel.getResourceBundle().getText("dateValidation"));
					}
				} else if (moment(_dataObj['validTo'])._d < moment(_dataObj['validFrom'])._d) {
					_msg.push(i18nModel.getResourceBundle().getText("dateValidation"));
				}

				// if (moment(_dataObj['validTo'])._d < moment(_dataObj['validFrom'])._d) {
				// 	_msg.push(i18nModel.getResourceBundle().getText("dateValidation"));
				// }
			}
			if (_dataObj["contractPrice"] === "1" && _dataObj["orderingUnit"] === undefined) {
				_msg.push(i18nModel.getResourceBundle().getText("orderUnitMandatoryValidation"));
			}

			//Check Shelf Life for Account Group Z010
			if (_dataObj['accountGroup'] === 'Z010' && _dataObj["shelfLife"] === undefined) {
				_msg.push(i18nModel.getResourceBundle().getText("validationNotBlank", i18nModel.getResourceBundle().getText("lblShelfLife")));
			}
			// if (_dataObj["offVendorPrice"] && Number(_dataObj["offVendorPrice"]) === 0){
			// 	_msg.push(i18nModel.getResourceBundle().getText("warningZero"),i18nModel.getResourceBundle().getText("lblOffVendorPrice"));
			// }
			return _msg;
		},
		_createJSONObjectAttachment: function(entitySet, attachment, vendorNo) {
			let obj = {};
			switch (entitySet) {
				case "Generate_attachmentSet":
					obj.Lifnr = vendorNo;
					obj.ZdocType = "";
					obj.ZfileData = attachment.fileData;
					obj.Zftitle = attachment.fileName;
					obj.ZfileName = attachment.fileName;
					obj.ZfileExt = attachment.fileExtension;
					break;
			}
			return obj;
		},
		_createJSONObject: function(entitySet, _headerData, itemData, attributesData, dcData, attachmentData, branchData) {
			let obj = {};
			switch (entitySet) {
				case "A_VDM_HDRSet":
					obj.Bukrs = _headerData.companyCode;
					obj.ItemsS = _headerData.totalItems;
					obj.Land1 = _headerData.country;
					obj.Lifnr = _headerData.supplierCode;
					obj.Ekorg = _headerData.purchasingOrg;
					obj.CatalogueName = _headerData.catalogName;
					obj.CatalogueText = _headerData.catalogDescription;
					obj.PLifnr = _headerData.vendorCode;
					obj.Currency = _headerData.currencyKey;
					obj.ZcataType = itemData[0].requestType;
					obj.Region = _headerData.regionCode;

					let _itemData = [];
					let _attributesData = [];
					let _attachmentData = [];
					let _branchData = [];
					_.forEach(itemData, function(item) {
						_itemData.push({
							"ZcatalogueItm": item.itemNo,
							"Matnr": item.articleCode,
							"Maktx": item.articleDescription,
							"Mtart": item.articleType,
							"Matkl": item.merchandiseCategory,
							//"Bismt": item.articleCode,
							"Meins": item.baseUOM,
							"Bstme": item.orderingUnit,
							"Umrez": item.conversionFactor !== undefined ? item.conversionFactor.toString() !== "" && item.conversionFactor !== undefined ?
								item.conversionFactor : "0" : "0",
							"Raube": item.storageCondition,
							"Tempb": item.temperatureCondition,
							"Mhdrz": item.shelfLife !== undefined ? item.shelfLife !== "" && item.shelfLife !== undefined ? item.shelfLife : "0" : "0",
							"Minbm": item.minimumQuantity,
							"ManfrName": item.manufacturerName ? item.manufacturerName.trim() : "",
							"Mfrnr": item.manufacturerVendorCode,
							"Idnlf": item.manufacturerProductCode,
							"Datab": item.validFrom,
							"Datbi": item.validTo,
							"Kbetr": item.offVendorPrice.toString(),
							"Mwskz": item.taxPercentage,
							"Priceunit": Number(item.contractPrice).toString(),
							"WwghaL1": item.level1Code,
							"WwghbL1": item.level1Description,
							"WwghaL2": item.level2Code,
							"WwghbL2": item.level2Description,
							"WwghaL3": item.level3Code,
							"WwghbL3": item.level3Description,
							"WwghaL4": item.level4Code,
							"WwghbL4": item.level4Description,
							"WwghaL5": item.level5Code,
							"WwghbL5": item.level5Description,
							"WwghaL6": item.level6Code,
							"WwghbL6": item.level6Description
						});
					});
					_.forEach(attributesData, function(attribute) {
						if (attribute.attributeValue !== undefined) {
							_attributesData.push({
								"ZcatalogueItm": attribute.itemNo,
								"Atnam": attribute.attributeKey,
								"Atwrt": _.isBoolean(attribute.attributeValue) ? attribute.attributeValue ? 'X' : '' : attribute.attributeValue.toString(),
								"Atfor": attribute.attributeDataType
							});
						}

					});
					_.forEach(attachmentData, function(attachment) {
						_attachmentData.push({
							"ZcatalogueItm": attachment.itemNo,
							"ZdocType": "", //attachment.fileType,
							"ZfileData": attachment.fileData,
							"Zftitle": attachment.fileName,
							"ZfileName": attachment.fileName,
							"ZfileExt": attachment.fileExtension
						})
					});
					_.forEach(branchData, function(branch) {
						_branchData.push({
							"ZcatalogueItm": branch.itemNo,
							"Lifnr": branch.branchCode,
							"MainVend": branch.isMainVendor ? 'X' : ''
						});
					});
					obj.ARTICLE_ITEM = _itemData;
					obj.ARTICLE_ATTR = _attributesData;
					obj.ARTICLE_ATTACH = _attachmentData;
					obj.ARTICLE_VENDOR = _branchData;
					break;
				case "requestDraft":
					obj.companyCode = _headerData.companyCode;
					obj.totalItems = _headerData.totalItems;
					obj.country = _headerData.country;
					obj.vendorCode = _headerData.supplierCode;
					obj.purchasingOrg = _headerData.purchasingOrg;
					obj.catalogName = _headerData.catalogName;
					obj.catalogDescription = _headerData.catalogDescription;
					obj.parentvendor = _headerData.vendorCode;
					obj.currencyKey = _headerData.currencyKey;
					obj.radioSelection = _headerData.radioSelection;
					obj.regionCode = _headerData.regionCode;

					let _itemDataDraft = [];
					let _attributesDataDraft = [];
					let _attachmentDataDraft = [];
					let _branchDataDraft = [];
					_.forEach(itemData, function(item) {
						_itemDataDraft.push({
							"itemNo": item.itemNo,
							"articleCode": item.articleCode,
							"articleDescription": item.articleDescription,
							"articleType": item.articleType,
							"merchandiseCategory": item.merchandiseCategory,
							//"Bismt": item.articleCode,
							"baseUOM": item.baseUOM,
							"orderingUnit": item.orderingUnit,
							"conversionFactor": item.conversionFactor !== undefined ? item.conversionFactor.toString() !== "" && item.conversionFactor !==
								undefined ?
								item.conversionFactor : "0" : "0",
							"storageCondition": item.storageCondition,
							"temperatureCondition": item.temperatureCondition,
							"shelfLife": item.shelfLife,
							"minimumQuantity": item.minimumQuantity,
							"manufacturerName": item.manufacturerName ? item.manufacturerName.trim() : "",
							"manufacturerVendorCode": item.manufacturerVendorCode,
							"manufacturerProductCode": item.manufacturerProductCode,
							"validFrom": item.validFrom,
							"validTo": item.validTo,
							"offVendorPrice": item.offVendorPrice,
							"taxPercentage": item.taxPercentage,
							"contractPrice": Number(item.contractPrice).toString(),
							"level1Code": item.level1Code,
							"level1Description": item.level1Description,
							"level2Code": item.level2Code,
							"level2Description": item.level2Description,
							"level3Code": item.level3Code,
							"level3Description": item.level3Description,
							"level4Code": item.level4Code,
							"level4Description": item.level4Description,
							"level5Code": item.level5Code,
							"level5Description": item.level5Description,
							"level6Code": item.level6Code,
							"level6Description": item.level6Description,
							"requestType": item.requestType,
							"isPriceUpdate": item.isPriceUpdate,
							"isImageUpdate": item.isImageUpdate,
						});
					});
					_.forEach(attributesData, function(attribute) {
						if (attribute.attributeValue !== undefined) {
							_attributesDataDraft.push({
								"itemNo": attribute.itemNo,
								"attributeKey": attribute.attributeKey,
								"attributeValue": _.isBoolean(attribute.attributeValue) ? attribute.attributeValue ? 'X' : '' : attribute.attributeValue.toString(),
								"attributeDataType": attribute.attributeDataType
							});
						}

					});
					_.forEach(attachmentData, function(attachment) {
						_attachmentDataDraft.push({
							"itemNo": attachment.itemNo,
							"fileType": "", //attachment.fileType,
							"fileData": attachment.fileData,
							"fileName": attachment.fileName,
							"fileName": attachment.fileName,
							"fileExtension": attachment.fileExtension,
							"isAttachmentId": attachment.isAttachmentId,
							"actualFileName": attachment.actualFileName
						})
					});
					_.forEach(branchData, function(branch) {
						_branchDataDraft.push({
							"itemNo": branch.itemNo,
							"branchCode": branch.branchCode
						});
					});
					obj.catalogItems = _itemDataDraft;
					obj.catalogAttributes = _attributesDataDraft;
					obj.catalogAttachments = _attachmentDataDraft;
					obj.catalogBranch = _branchDataDraft;
					break;
				case "backgroundReport":
					obj.inputDDflag = _headerData.inputDDflag;
					obj.inputL3Code = _headerData.inputL3Code;
					obj.inputL4Code = _headerData.inputL4Code;
					obj.inputNoOfDays = _headerData.inputNoOfDays;
					obj.inputReportType = _headerData.inputReportType;
					obj.inputSupplierCode = _headerData.inputSupplierCode;
					obj.inputZDVendor = _headerData.inputZDVendor;
					let _dataFields = [];
					_.forEach(itemData, function(item) {
						delete item['isText'];
						_dataFields.push(item);
					});
					obj.dataFields = _dataFields;
			}
			return obj;
		}
	};
}());