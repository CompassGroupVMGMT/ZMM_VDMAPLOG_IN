sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"ZMM_VENDORAPP_IN_REP/util/UIHelper",
	"ZMM_VENDORAPP_IN_REP/libs/lodash",
	"ZMM_VENDORAPP_IN_REP/libs/moment",
	"ZMM_VENDORAPP_IN_REP/util/DataHelper",
	"ZMM_VENDORAPP_IN_REP/libs/FileSaver",
	"ZMM_VENDORAPP_IN_REP/libs/xlsx",
	"ZMM_VENDORAPP_IN_REP/libs/hash",
	'sap/ui/model/Filter',
	"sap/ui/model/FilterOperator",
	"sap/ui/model/FilterType"
], function (Controller, JSONModel, UIHelper, lodash, momentjs, DataHelper, FileSaver, xlsxjs, hash, Filter, FilterOperator, FilterType) {
	"use strict";
	var oController;
	return Controller.extend("ZMM_VENDORAPP_IN_REP.controller.Overview", {
		_getDateDifference: function (noOfDays, isAdd) {
			let that = this;
			let _currentDate = new Date();
			if (isAdd) {
				let _momentDate = moment(_currentDate).format(that.getConstants("dateFormat"));
				return moment(_momentDate, that.getConstants("dateFormat")).add(noOfDays, 'days');
			}
		},
		_buildFilterValues: function (_property, values, referenceValues) {
			let that = this;
			let _urlString = "";
			_urlString += "(";
			switch (_property) {
			case "Catalogue_Status_":
				_.forEach(values, function (_value, index) {
					if (index > 0) {
						_urlString += encodeURIComponent(' or ');
					}
					_.forEach(referenceValues, function (referenceValue, idx) {
						let _referenceValue = UIHelper.padWithZeros(referenceValue, 2);
						if (idx > 0) {
							_urlString += encodeURIComponent(' or ');
						}

						_urlString += _property + _referenceValue + encodeURIComponent(" eq '" + _value) + "'";
					});
				});
				break;
			case "Possible_agents_":
				_.forEach(values, function (_value, index) {
					if (index > 0) {
						_urlString += encodeURIComponent(' or ');
					}
					_.forEach(referenceValues, function (referenceValue, idx) {
						let _referenceValue = UIHelper.padWithZeros(referenceValue, 2);
						if (idx > 0) {
							_urlString += encodeURIComponent(' or ');
						}
						_urlString += "substringof('" + encodeURIComponent(_value) + "'," + _property + _referenceValue + ")";
					});
				});
				break;
			case "Level_code4":
				_.forEach(values, function (_value, idx) {

					if (idx > 0) {
						_urlString += encodeURIComponent(' or ');
					}

					_urlString += _property + encodeURIComponent(" eq '" + _value) + "'";
				});
				break;
			}
			_urlString += ")";
			return _urlString;
		},
		_formatTime: function (_time) {
			return moment('2000-01-01 00:00:00').add(moment.duration(_time)).format('HH:mm:ss A');
		},
		_cleanUpData: function (data) {
			let that = this;
			//Find Unique Catalogs
			let _uniqueCatalogs = _.uniqBy(_.cloneDeep(data), 'uniqueKey');
			let _data = _.cloneDeep(data);
			_.forEach(_uniqueCatalogs, function (uniqueCatalog) {
				let _catalogData = _.filter(_data, {
					uniqueKey: uniqueCatalog.uniqueKey
				});
				let _groupedLevel = _.groupBy(_catalogData, 'approverLevel');

				let _groupedKeys = _.keys(_groupedLevel);
				_.forEach(_groupedKeys, function (key) {

					let _levelObjects = _groupedLevel[key];
					let _mergedObject = _.merge(..._levelObjects);
					uniqueCatalog["approverLog" + key] = _mergedObject;
				});
			});
			return _uniqueCatalogs;
		},
		_formatTableData: function (_cleanedData) {
			let that = this;
			let _formattedArray = [],
				_finalFormattedArray = [];

			_.forEach(_cleanedData, function (cleanRecord) {
				let _obj = {};
				_obj["catalogId"] = cleanRecord["catalogId"];
				_obj["level4Code"] = cleanRecord["level4Code"];
				_obj["level4Description"] = cleanRecord["level4Description"];
				_obj["creationDate"] = cleanRecord["creationDate"];
				_obj["creationTime"] = cleanRecord["creationTime"];
				_obj["createdBy"] = cleanRecord["createdBy"];
				_obj["uniqueKey"] = cleanRecord["uniqueKey"];
				_obj["isRowSelected"] = false;

				let _approvalKeys = ["01", "02", "03", "04", "05"];
				let bRejectFlag = false;
				let bLvlApr = false;
				let bInProc = false
				let iApplogCnt = 0;
				let iActualApproved = 0
				_.forEach(_approvalKeys, function (approvalKey) {
					_obj["level" + approvalKey + "Status"] = "";
					if (_.has(cleanRecord, 'approverLog' + approvalKey)) {
						let _approvalTextSuffix = '';
						if (cleanRecord["approverLog" + approvalKey]["catalogStatus"] === 'A' || cleanRecord["approverLog" + approvalKey][
								"catalogStatus"
							] === 'R' || cleanRecord["approverLog" + approvalKey]["catalogStatus"] === 'I') {
							var sCode = cleanRecord["approverLog" + approvalKey]["catalogStatus"] === 'I' ? cleanRecord["approverLog" + approvalKey]["Possible_agents"].split("/")[0] : cleanRecord["approverLog" + approvalKey]["approvedBy"]	
							if(sCode.substr(0,2) === "00"){
								sCode = sCode.substr(2)
							}
							let _approverTextObj = _.find(oController.getView().getModel("userMasterModel").getData(), {
								code: sCode
							});
							if (_approverTextObj && _approverTextObj !== undefined) {
								_approvalTextSuffix = " ( " + _approverTextObj.description + " ) ";
							}
						}
						iApplogCnt = iApplogCnt + 1;
						_obj["level" + approvalKey + "Status"] = cleanRecord["approverLog" + approvalKey]["catalogStatusText"] + _approvalTextSuffix;
						_obj["approverLog" + approvalKey] = cleanRecord["approverLog" + approvalKey];
						_obj["level" + approvalKey + "StatusActive"] = _obj["level" + approvalKey + "Status"] !== "";
						// BOC by Shivam for CR 143395 to add new status
						if (_obj["approverLog" + approvalKey]["Catalogue_Status"] === "R") {
							bRejectFlag = true;
						}
						if (_obj["approverLog" + approvalKey]["Catalogue_Status"] === "A") {
							bLvlApr = true;
							iActualApproved = iActualApproved + 1;
						}
						if (_obj["approverLog" + approvalKey]["Catalogue_Status"] === "I") {
							bInProc = true;
						}

						// EOC by Shivam for CR 143395 to add new status	
					}
				});
				// BOC by Shivam for CR 143395 to add new status
				if (_.has(_obj, "approverLog01") && _obj["approverLog01"]["Catalogue_Status"] === "I") {
					_obj["code"] = "S";
					_obj["finalStatus"] = that.getView().getModel("i18n").getResourceBundle().getText("vdmreport.lblStatusSubmitted");
				}
				if (bRejectFlag) {
					_obj["code"] = "R";
					_obj["finalStatus"] = that.getView().getModel("i18n").getResourceBundle().getText("vdmreport.lblStatusRejected");
				}
				if (bInProc && bLvlApr) {
					_obj["code"] = "P";
					_obj["finalStatus"] = that.getView().getModel("i18n").getResourceBundle().getText("vdmreport.lblStatusPartiallyApproved");
				}
				if (iApplogCnt === iActualApproved) {
					_obj["code"] = "A";
					_obj["finalStatus"] = that.getView().getModel("i18n").getResourceBundle().getText("vdmreport.lblStatusApproved");
				}
				if (_.has(_obj, "approverLog01") === false && _.has(_obj, "approverLog05") === true && _obj["approverLog05"]["Catalogue_Status"] !==
					"") {
					_obj["code"] = _obj["approverLog05"]["Catalogue_Status"] === "I" ? "S" : _obj["approverLog05"]["Catalogue_Status"];
					if(_obj["approverLog05"]["Catalogue_Status"] === "I"){
						_obj["finalStatus"] = that.getView().getModel("i18n").getResourceBundle().getText("vdmreport.lblStatusSubmitted"); 
					} else if(_obj["approverLog05"]["Catalogue_Status"] === "A") {
						_obj["finalStatus"] = that.getView().getModel("i18n").getResourceBundle().getText("vdmreport.lblStatusApproved");
					} else if(_obj["approverLog05"]["Catalogue_Status"] === "R") {
						_obj["finalStatus"] = that.getView().getModel("i18n").getResourceBundle().getText("vdmreport.lblStatusRejected");
					}
					
				}
				// EOC by Shivam for CR 143395 to add new status

				_formattedArray.push(_obj);
			});
			// BOC by Shivam for CR 143395 to add new status
			that.getView().byId("idMainTable").setSelectedIndex(-1)
			if (that.getView().getModel("filterViewModel").getProperty("/catalogNumber") !== "") {
				_finalFormattedArray = _.concat(_finalFormattedArray, _.filter(_formattedArray, {
					"catalogId": that.getView().getModel("filterViewModel").getProperty("/catalogNumber")
				}));
			} else {
				let _catalogStatus = that.getView().getModel("filterViewModel").getProperty("/approvalStatusCodes");
				let _finalStatusCode = [];
				if (_catalogStatus[0] === "") {
					_catalogStatus = _catalogStatus.shift();
				}

				_.forEach(_catalogStatus, function (status) {
					if (status === "I") {
						_finalStatusCode.push({
							"code": "P"
						});
						_finalStatusCode.push({
							"code": "S"
						});
					} else {
						_finalStatusCode.push({
							"code": status
						});
					}
				});
				_finalStatusCode = _.uniqBy(_finalStatusCode, 'code');
				_.forEach(_finalStatusCode, function (valueObj) {
					_finalFormattedArray = _.concat(_finalFormattedArray, _.filter(_formattedArray, valueObj));
				});

				// EOC by Shivam for CR 143395 to add new status	

			}
			return _finalFormattedArray;

		},
		_formatCommentsData: function (_itemData) {
			let that = this;
			_.forEach(_itemData, function (cleanRecord) {
				let _obj = {};
				let _approvalKeys = ["01", "02", "03", "04", "05"];
				_.forEach(_approvalKeys, function (approvalKey) {

					if (_.has(cleanRecord, 'Approver_Comments_' + approvalKey)) {
						cleanRecord["headerComments" + approvalKey] = cleanRecord["Approver_Comments_" + approvalKey];
					} else {
						cleanRecord["headerComments" + approvalKey] = "";
					}
					if (_.has(cleanRecord, 'Item_Comments_' + approvalKey)) {
						cleanRecord["itemComments" + approvalKey] = cleanRecord["Item_Comments_" + approvalKey];
					} else {
						cleanRecord["itemComments" + approvalKey] = "";
					}
				});
			});
			return _itemData;
		},
		hideBusyIndicator: function () {
			sap.ui.core.BusyIndicator.hide();
		},
		showBusyIndicator: function () {
			sap.ui.core.BusyIndicator.show();
			sap.ui.core.BusyIndicator.show(0);
		},
		createLocalModel: function (modelName, data) {
			let model = new JSONModel();
			model.setData(data);
			model.setSizeLimit(data.length);
			this.getView().setModel(model, modelName);
		},
		getConstants: function (variable) {
			switch (variable) {
			case "supplier":
				return DataHelper._getVendor() !== "" && DataHelper._getVendor() !== undefined ? DataHelper._getVendor() : "600000011";
				break;
			case "countryCode":
				return "IN";
				break;
			case "language1": //1 Character language
				let _language1 = sap.ui.getCore().getConfiguration().getLanguage().split("-")[0].toUpperCase();
				return _language1.substr(0, 1);
				break;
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
		_convertValuesForExcel: function (key, _object) {
			let that = this;
			let oBundle = that.getView().getModel("i18n").getResourceBundle();
			switch (key) {
			case 'COUNTRY_OF_ORIGIN':
				let _cooArr = [];
				let _countryOfOriginArr = _object[key].split(",");
				let _countryMaster = _.find(oController.getView().getModel("attributesModel").getData(), {
					attributeKey: key
				}).dataValues;
				_.forEach(_countryOfOriginArr, function (countryCode) {
					if (_.find(_countryMaster, {
							code: countryCode
						})) {
						_cooArr.push(_.find(_countryMaster, {
							code: countryCode
						}).description);
					}
				});
				_object[key + "TEXT"] = _cooArr.join(",");

				break;
			case 'PROCESS_OF_ORIGIN':
				let _pooArr = [];
				let _processOfOriginArr = _object[key].split(",");
				let _processMaster = _.find(oController.getView().getModel("attributesModel").getData(), {
					attributeKey: key
				}).dataValues;
				_.forEach(_processOfOriginArr, function (countryCode) {
					if (_.find(_processMaster, {
							code: countryCode
						})) {
						_pooArr.push(_.find(_processMaster, {
							code: countryCode
						}).description);
					}
				});
				_object[key + "TEXT"] = _pooArr.join(",");
				break;
			}
		},
		/*Fragments*/
		_getWorkflowDetails: function (_workflowDetailObject) {
			var that = this;
			if (!this._workflowDetailFragment) {
				this._workflowDetailFragment = sap.ui.xmlfragment("WorkflowDetails", "ZMM_VENDORAPP_IN_REP.view.fragments.workflowDetails", this);
			}
			console.log(_workflowDetailObject);
			let _workflowModel = new JSONModel();
			_workflowModel.setProperty("/workflowText", _workflowDetailObject["catalogId"]);
			_workflowModel.setProperty("/runtimeStatusText", _workflowDetailObject["catalogStatusText"]);

			_workflowModel.setProperty("/approvers", _workflowDetailObject["possibleApprovers"]);
			_workflowModel.setProperty("/lastChangedOn", _workflowDetailObject["creationDate"]);

			_workflowModel.setProperty("/isLastChangeVisible", true);

			_workflowDetailObject["approverTitle"] = _workflowDetailObject["catalogStatus"] === "A" ? "Approved By" :
				"Pending With";
			let _approverTitle = _workflowDetailObject["catalogStatus"] === "A" ? "Approved By" : "Pending With";
			_workflowModel.setProperty("/approverTitle", _approverTitle);

			_workflowDetailObject["lastChangedOnDisplay"] = _workflowDetailObject["creationDate"] !== "" ? " on " + _workflowDetailObject[
				"creationDate"] : "";

			_.forEach(Object.keys(_workflowDetailObject), function (key) {
				_workflowModel.setProperty("/" + key, _workflowDetailObject[key]);
			});

			//_workflowModel.setData(_workflowDetailObject);
			this._workflowDetailFragment.setModel(_workflowModel, "workflowModel");

			let _approverModel = new JSONModel();
			_approverModel.setProperty("/approverTitle", _workflowDetailObject["catalogStatus"] === "A" ? "Approver" :
				"Pending With");
			_approverModel.setData(_workflowDetailObject["catalogStatus"] === "A" ? _workflowDetailObject["possibleApprovers"] :
				_workflowDetailObject["possibleApprovers"]);
			this._workflowDetailFragment.setModel(_approverModel, "approverModel");

			let processorsModel = new JSONModel();
			let _data = _workflowDetailObject["approvedBy"] !== "" ? _workflowDetailObject["approvedBy"].split("/") : [];
			let _arr = [];
			_.forEach(_data, function (obj) {
				_arr.push({
					"userName": obj,
					"userNameDescription": _.find(oController.getView().getModel("userMasterModel").getData(), {
						code: obj
					}) ? _.find(oController.getView().getModel("userMasterModel").getData(), {
						code: obj
					}).description : obj,
					"label": "Approved By"
				});
			});
			if (_workflowDetailObject["approvalComments"] !== "") {
				_arr.push({
					"userName": _workflowDetailObject["approvalComments"],
					"label": "Comments"
				});
			}

			processorsModel.setData(_arr);
			this._workflowDetailFragment.setModel(processorsModel, "processorsModel");

			let receipientsModel = new JSONModel();
			let _data1 = _workflowDetailObject["possibleApprovers"] !== "" ? _workflowDetailObject["possibleApprovers"].split("/") : [];
			let _arr1 = [];
			_.forEach(_data1, function (obj) {
				_arr1.push({
					"userName": obj,
					"userNameDescription": _.find(oController.getView().getModel("userMasterModel").getData(), {
						code: obj
					}) ? _.find(oController.getView().getModel("userMasterModel").getData(), {
						code: obj
					}).description : obj,
				});
			})
			receipientsModel.setData(_arr1);
			this._workflowDetailFragment.setModel(receipientsModel, "receipientsModel");

			let assignedPrincipals = new JSONModel();

			return this._workflowDetailFragment;
		},
		_getTableSettingsFragment: function (viewModel) {
			var that = this;
			if (!this._tableSettingFragment) {
				this._tableSettingFragment = sap.ui.xmlfragment("TableSetting", "ZMM_VENDORAPP_IN_REP.view.fragments.tableSettings", this);
			}
			this._tableSettingFragment.setModel(that.getOwnerComponent().getModel("i18n"), "i18n");
			this._tableSettingFragment.setModel(viewModel, "viewModel");
			return this._tableSettingFragment;
		},
		/*Default Functions*/
		onInit: function () {
			let that = this;
			this.oRouter = sap.ui.core.UIComponent.getRouterFor(this);
			oController = this;
			window.localStorage.removeItem("SEARCHPARAM");
		},
		onBeforeRendering: function () {

		},
		onAfterRendering: function () {
			let that = this;
			this.oDataModel = this.getView().getModel("oDataModel");
			if (this.oDataModel) {
				that.vendorPortalUrl = this.oDataModel.sServiceUrl;
			}
			that._initModels();
			that._onLoadData();

			if (window.localStorage.getItem("SEARCHPARAM")) {

				let _searchArray = JSON.parse(window.localStorage.getItem("SEARCHPARAM"));
				that.getView().getModel("filterViewModel").setProperty("/level4Code", _searchArray["level4Code"]);
				that.getView().getModel("filterViewModel").setProperty("/catalogNumber", _searchArray["catalogNumber"]);
				that.getView().getModel("filterViewModel").setProperty("/approverLevelCode", _searchArray["approverLevelCode"]);
				that.getView().getModel("filterViewModel").setProperty("/approvalStatusCodes", _searchArray["approvalStatusCodes"]);
				that.getView().getModel("filterViewModel").setProperty("/possibleApproverCodes", _searchArray["possibleApproverCodes"]);

				that.getView().getModel("possibleApproverModel").setData(_searchArray["POSSIBLEAPPROVERMODEL"]);
				if (_searchArray["level4Code"].length > 0) {
					that.getView().getModel("viewModel").setProperty("/enablePossibleApprover", true);
				}

				let _formattedTableData = _searchArray["SEARCHDATA"];
				that.getView().getModel("approverLogModel").setData(_formattedTableData);
				that.getView().getModel("viewModel").setProperty("/approvalLogCount", _formattedTableData.length);
				that.getView().getModel("viewModel").setProperty("/dataLoaded", _formattedTableData.length > 0);
				that.getView().getModel("viewModel").setProperty("/tableHeaderVisible", _formattedTableData.length > 0);

			}

		},
		onExit: function () {
			window.localStorage.removeItem("SEARCHPARAM");
		},
		_initModels: function () {
			let that = this;
			let _arr = [];

			let displayModel = new JSONModel();
			displayModel.setData(_arr);
			displayModel.setProperty("/fixedRows", 7);
			that.getView().setModel(displayModel, "displayModel");

			let viewModel = new JSONModel();
			viewModel.setData(_arr);
			viewModel.setProperty("/tableHeaderVisible", false);
			viewModel.setProperty("/fixedRows", 9);
			viewModel.setProperty("/dataLoaded", false);
			viewModel.setProperty("/isPreviewBusy", false);
			viewModel.setProperty("/enablePossibleApprover", false);
			that.getView().setModel(viewModel, "viewModel");

			let level4Model = new JSONModel();
			level4Model.setData(_arr);
			that.getView().setModel(level4Model, "level4Model");

			let approverLevelModel = new JSONModel();
			approverLevelModel.setData(DataHelper._getApprovalLevel(that.getView().getModel("i18n")));
			that.getView().setModel(approverLevelModel, "approverLevelModel");

			let approvalStatusModel = new JSONModel();
			approvalStatusModel.setData(DataHelper._getStatuses(that.getView().getModel("i18n")));
			that.getView().setModel(approvalStatusModel, "approvalStatusModel");

			let approverLogModel = new JSONModel();
			approverLogModel.setData([]);
			that.getView().setModel(approverLogModel, "approverLogModel");

			let doaModel = new JSONModel();
			doaModel.setData([]);
			that.getView().setModel(doaModel, "doaModel");

			let possibleApproverModel = new JSONModel();
			possibleApproverModel.setData([]);
			that.getView().setModel(possibleApproverModel, "possibleApproverModel");

			let filterViewModel = new JSONModel();
			filterViewModel.setProperty("/level4Code", null);
			filterViewModel.setProperty("/catalogNumber", "");
			filterViewModel.setProperty("/approverLevelCode", null);
			filterViewModel.setProperty("/approvalStatusCodes", null);
			filterViewModel.setProperty("/creationFromDate", new Date());
			filterViewModel.setProperty("/creationToDate", that._getDateDifference(15, true)._d);
			if (sap.ushell.Container && sap.ushell.Container.getService("UserInfo")) {
				filterViewModel.setProperty("/possibleApproverCodes", sap.ushell.Container.getService("UserInfo") ? sap.ushell.Container.getService(
					"UserInfo").getId() : "");
			} else {
				filterViewModel.setProperty("/possibleApproverCodes", "");
			}

			that.getView().setModel(filterViewModel, "filterViewModel");

			/*For Detail View*/
			that.createLocalModel("level1Model", _arr);
			that.createLocalModel("level2Model", _arr);
			that.createLocalModel("level3Model", _arr);
			that.createLocalModel("level5Model", _arr);
			that.createLocalModel("level6Model", _arr);
			let contractPriceModel = new JSONModel();
			contractPriceModel.setData([{
				"code": "1",
				"description": "Order Unit"
			}, {
				"code": "2",
				"description": "Base Unit"
			}]);
			that.getView().setModel(contractPriceModel, "contractPriceModel");
			let branchModel = new JSONModel();
			branchModel.setData(_arr);
			this.getView().setModel(branchModel, "branchModel");

			let branchMasterModel = new JSONModel();
			branchMasterModel.setData(_arr);
			this.getView().setModel(branchMasterModel, "branchMasterModel");

			/*BOC - Region*/
			let regionModel = new JSONModel();
			regionModel.setData(_arr);
			this.getView().setModel(regionModel, "regionModel");
			/*BOC - Region*/

		},
		_setDefaultSearchParam: function (doaModelData) {
			let that = this;
			if (!window.localStorage.getItem("SEARCHPARAM")) {
				if (sap.ushell.Container && sap.ushell.Container.getService("UserInfo")) {
					let _defaultApproverLevels = _.uniqBy(_.filter(doaModelData, {
						code: sap.ushell.Container.getService("UserInfo").getId()
					}), 'ApprovalLevel');
					let _defaultLevel4 = _.uniqBy(_.filter(doaModelData, {
						code: sap.ushell.Container.getService("UserInfo").getId()
					}), 'ApprovalLevel');

					let _approvalLevelCodes = [];
					let _approvalStatusCodes = [];
					_.forEach(_defaultApproverLevels, function (approvalLevel) {
						_approvalLevelCodes.push(approvalLevel.ApprovalLevel);
					});
					if (_approvalLevelCodes.length > 0) {
						that.getView().getModel("filterViewModel").setProperty("/approverLevelCode", _approvalLevelCodes);

						_approvalStatusCodes.push("I");
						that.getView().getModel("filterViewModel").setProperty("/approvalStatusCodes", _approvalStatusCodes);
					}

					let _level4Codes = [];
					_.forEach(_defaultLevel4, function (_defaultlevel4Code) {
						_level4Codes.push(_defaultlevel4Code.level4Code);
					});
					if (_level4Codes.length > 0) {
						that.getView().getModel("filterViewModel").setProperty("/level4Code", _level4Codes);
						that.getView().getModel("filterViewModel").setProperty("/possibleApproverCodes", sap.ushell.Container.getService("UserInfo").getId());

						that.getView().getModel("viewModel").setProperty("/enablePossibleApprover", true);

						let _possibleApprovers = [];
						that.getView().getModel("possibleApproverModel").setData([]);
						_.forEach(_level4Codes, function (l4Code) {
							let _filteredApprovers = _.filter(that.getView().getModel("doaModel").getData(), {
								level4Code: l4Code
							});
							_possibleApprovers = _possibleApprovers.concat(_filteredApprovers);
						});
						if (_possibleApprovers.length > 0) {
							_possibleApprovers.splice(0, 1, {
								"code": "",
								"description": ""
							});
						}
						that.getView().getModel("possibleApproverModel").setData(_.uniqBy(_possibleApprovers, 'code'));
					} else {
						that.getView().getModel("filterViewModel").setProperty("/possibleApproverCodes", "");
						that.getView().getModel("viewModel").setProperty("/enablePossibleApprover", false);
					}
				}
			}
		},
		/*Screen Interactions*/
		_performLocalFilter: function (oData) {
			let that = this;
			//Setting all properties as true
			_.forEach(oData, function (obj) {
				obj.isFilterL4 = true;
				obj.isFilterApproverLevel = true;
				obj.isFilterStatus = true;
				obj.isFilterPossibleApprover = true;
				obj.uniqueKey = obj.Catalogue_Number + obj.Level_code4;
			});

			let _data = _.cloneDeep(oData);
			let _approverStatusdata = _.cloneDeep(oData);
			let _possibleApproverdata = _.cloneDeep(oData);

			let _filterModel = that.getView().getModel("filterViewModel");
			let _isFilterL4 = false;
			let _isFilterApproverLevel = false;
			let _isFilterStatus = false;
			let _isFilterPossibleApprover = false;

			if (_filterModel.getProperty("/catalogNumber") !== "") {
				return _.filter(_data, {
					"Catalogue_Number": _filterModel.getProperty("/catalogNumber")
				});
			} else {

				if (_.isArray(_filterModel.getProperty("/level4Code")) && !_.isEmpty(_filterModel.getProperty("/level4Code"))) {
					let level4Codes = _filterModel.getProperty("/level4Code");
					if (level4Codes[0] === "") {
						level4Codes = level4Codes.shift();
					}
					_.forEach(oData, function (obj) {
						obj.isFilterL4 = _.indexOf(that.getView().getModel("filterViewModel").getProperty("/level4Code"), obj.Level_code4) !== -1;
					});

				}
				if (_.isArray(_filterModel.getProperty("/approverLevelCode")) && !_.isEmpty(_filterModel.getProperty("/approverLevelCode"))) {
					let _filterKeys = [];
					let _finalStatusCode = []
					let approverLevelCode = _filterModel.getProperty("/approverLevelCode");
					if (approverLevelCode[0] === "") {
						approverLevelCode = approverLevelCode.shift();
					}
					if (_.isArray(_filterModel.getProperty("/approvalStatusCodes")) && !_.isEmpty(_filterModel.getProperty("/approvalStatusCodes"))) {
						let _catalogStatus = _filterModel.getProperty("/approvalStatusCodes");
						if (_catalogStatus[0] === "") {
							_catalogStatus = _catalogStatus.shift();
						}
						// BOC by Shivam for CR 143395 to add new status
						_.forEach(_catalogStatus, function (status) {
							if (status === "P") {
								_finalStatusCode.push("A");
							} else if (status === "S") {
								_finalStatusCode.push("I");
							} else {
								_finalStatusCode.push(status);
							}
						});
						_finalStatusCode = _.uniq(_finalStatusCode);
						// EOC by Shivam for CR 143395 to add new status
						if (approverLevelCode.length > 0) {
							_.forEach(approverLevelCode, function (approverLevel) {
								_.forEach(_finalStatusCode, function (status) {
									let _key = "Catalogue_Status_" + approverLevel;
									let _obj = {};
									_obj["Catalogue_Status_" + approverLevel] = status;
									_filterKeys.push({
										"key": _key,
										"value": _obj
									});
								});
							});
						}
						let _groupedFilter = _.groupBy(_filterKeys, 'key');
						let _approvalStatusArray = [];
						_.forEach(Object.keys(_groupedFilter), function (groupKey) {
							let _values = _groupedFilter[groupKey];
							_.forEach(_values, function (valueObj) {
								_approvalStatusArray = _.concat(_approvalStatusArray, _.filter(_approverStatusdata, valueObj.value));
							});
						});
						_approvalStatusArray = _.sortBy(_approvalStatusArray, 'Catalogue_Number');
						_approvalStatusArray = _.uniq(_approvalStatusArray);

						_.forEach(oData, function (obj) {
							if (_.find(_approvalStatusArray, {
									"uniqueKey": obj.uniqueKey
								})) {
								obj.isFilterApproverLevel = true;
								obj.isFilterStatus = true;
							} else {
								obj.isFilterApproverLevel = false;
								obj.isFilterStatus = false;
							}
						});
					}

					let _possibleApproverArray = [];
					if (_filterModel.getProperty("/possibleApproverCodes") !== "") {
						let _approvercodes = _filterModel.getProperty("/possibleApproverCodes");
						let _approvers = [];
						let _possibleApproverId = _filterModel.getProperty("/possibleApproverCodes");
						_approvers.push(_filterModel.getProperty("/possibleApproverCodes"));
						if (approverLevelCode.length > 0) {
							_.forEach(approverLevelCode, function (approverLevel) {
								let _searchKey = "Possible_agents_" + approverLevel;
								let _approverResult = _.filter(_possibleApproverdata, function (obj) {
									return obj[_searchKey].indexOf(_possibleApproverId) !== -1;
								});
								_possibleApproverArray = _.concat(_possibleApproverArray, _approverResult);
							})
						}

						_possibleApproverArray = _.sortBy(_possibleApproverArray, 'Catalogue_Number');
						_possibleApproverArray = _.uniq(_possibleApproverArray);
						_.forEach(oData, function (obj) {
							if (_.find(_possibleApproverArray, {
									"uniqueKey": obj.uniqueKey
								})) {
								obj.isFilterPossibleApprover = true;
							} else {
								obj.isFilterPossibleApprover = false;
							}
						});
					}
				}
			}
			return _.filter(oData, {
				"isFilterL4": true,
				"isFilterApproverLevel": true,
				"isFilterStatus": true,
				"isFilterPossibleApprover": true
			});
		},
		_onSearchData: function () {
			let that = this;
			that._fetchApprovalLogNew().then(function (oResult) {
				oResult.results = that._performLocalFilter(oResult.results);
				if (oResult.results.length > 0) {

					let _uniqueCatalog = [];
					_.forEach(_.uniqBy(oResult.results, 'Catalogue_Number'), function (obj) {
						_uniqueCatalog.push(obj.Catalogue_Number);
					});
					let _results = [];

					that._fetchLog(_uniqueCatalog).then(function (oSuccess) {
						_.forEach(oSuccess.__batchResponses, function (oResponse) {
							_results = _.concat(_results, JSON.parse(oResponse.body).d.results);
						});

						if (oController.getView().getModel("filterViewModel").getProperty("/level4Code") !== "") {
							_.forEach(_results, function (obj) {
								obj.catalogId = obj.Catalogue_Number;
								obj.approverLevel = obj.Approval_Level;
								obj.approvedBy = obj.Approved_by;
								obj.approvalComments = obj.Approver_Comments;
								obj.catalogStatus = obj.Catalogue_Status;
								obj.catalogStatusText = DataHelper._getStatusText(obj.Catalogue_Status, that.getView().getModel("i18n"));
								obj.creationDate = moment(obj.Created_Date).format(that.getConstants("dateFormat"));
								obj.creationTime = obj.Created_Time !== "" && obj.Created_Time !== null ? oController._formatTime(obj.Created_Time) :
									"";
								obj.createdBy = obj.Created_by;
								obj.isFiori = obj.Fiori;
								obj.level4Code = obj.Level_code4;
								obj.level4Description = obj.Level_code4 ? DataHelper._getLevelDescription(obj.Level_code4, that.getView().getModel(
									"level4Model")) : obj.Level_code4;
								obj.possibleApprovers = obj.Possible_agents;
								obj.workItemId = obj.Work_item_ID;
								obj.uniqueKey = obj.catalogId + "" + obj.level4Code;
								obj.isVisible = _.indexOf(oController.getView().getModel("filterViewModel").getProperty("/level4Code"), obj.Level_code4) !==
									-1;
							});
						} else {
							_.forEach(_results, function (obj) {
								obj.catalogId = obj.Catalogue_Number;
								obj.approverLevel = obj.Approval_Level;
								obj.approvedBy = obj.Approved_by;
								obj.approvalComments = obj.Approver_Comments;
								obj.catalogStatus = obj.Catalogue_Status;
								obj.catalogStatusText = DataHelper._getStatusText(obj.Catalogue_Status, that.getView().getModel("i18n"));
								obj.creationDate = moment(obj.Created_Date).format(that.getConstants("dateFormat"));
								obj.creationTime = obj.Created_Time !== "" && obj.Created_Time !== null ? oController._formatTime(obj.Created_Time) :
									"";
								obj.createdBy = obj.Created_by;
								obj.isFiori = obj.Fiori;
								obj.level4Code = obj.Level_code4;
								obj.level4Description = obj.Level_code4 ? DataHelper._getLevelDescription(obj.Level_code4, that.getView().getModel(
									"level4Model")) : obj.Level_code4;
								obj.possibleApprovers = obj.Possible_agents;
								obj.workItemId = obj.Work_item_ID;
								obj.uniqueKey = obj.catalogId + "" + obj.level4Code;
								obj.isVisible = true;
							});
						}
						let _cleanedData = that._cleanUpData(_.filter(_results, {
							isVisible: true
						}));
						let _formattedTableData = that._formatTableData(_cleanedData);
						that.getView().getModel("approverLogModel").setData(_formattedTableData);
						that.getView().getModel("viewModel").setProperty("/approvalLogCount", _formattedTableData.length);
						that.getView().getModel("viewModel").setProperty("/dataLoaded", _formattedTableData.length > 0);
						that.getView().getModel("viewModel").setProperty("/tableHeaderVisible", _formattedTableData.length > 0);

					});

					// debugger;
					// let _cleanedData = that._cleanUpData(oSuccess.results);
					// let _formattedTableData = that._formatTableData(_cleanedData);
					// that.getView().getModel("approverLogModel").setData(_formattedTableData);
					// that.getView().getModel("viewModel").setProperty("/approvalLogCount", _formattedTableData.length);
					// that.getView().getModel("viewModel").setProperty("/dataLoaded", _formattedTableData.length > 0);
					// that.getView().getModel("viewModel").setProperty("/tableHeaderVisible", _formattedTableData.length > 0);

				} else {
					that.hideBusyIndicator();
					let _formattedTableData = [];
					that.getView().getModel("approverLogModel").setData(_formattedTableData);
					that.getView().getModel("viewModel").setProperty("/approvalLogCount", _formattedTableData.length);
					that.getView().getModel("viewModel").setProperty("/dataLoaded", _formattedTableData.length > 0);
					that.getView().getModel("viewModel").setProperty("/tableHeaderVisible", _formattedTableData.length > 0);
				}

			}, function (oError) {

			});
		},
		_onTableSettings: function (oEvent) {
			let that = this;
			that._getTableSettingsFragment(that.getView().getModel("viewModel")).openBy(oEvent.getSource());
		},
		_onUpdateTableRows: function (oEvent) {
			let that = this;
			oEvent.getSource().getParent().getParent().close();
			that.getView().getModel("viewModel").setProperty("/fixedRows", Number(that.getView().getModel("viewModel").getProperty("/fixedRows")));
		},
		_onClearFilters: function () {

		},
		_onCancelFilter: function () {

		},
		_onL4SelectAll: function (oEvent) {
			let that = this;
			let _isChecked = oController.getView().getModel("filterViewModel").getProperty("/level4All");
			let _levelArr = [];
			if (_isChecked) {
				_.forEach(oController.getView().getModel("level4Model").getData(), function (_level3) {
					_levelArr.push(_level3.code);
				});
			}
			oController.getView().getModel("filterViewModel").setProperty("/level4Code", _levelArr);

			if (_levelArr.length > 0) {
				that.getView().getModel("viewModel").setProperty("/enablePossibleApprover", true);
				let _possibleApprovers = [];
				that.getView().getModel("possibleApproverModel").setData([]);
				_.forEach(_levelArr, function (l4Code) {
					let _filteredApprovers = _.filter(that.getView().getModel("doaModel").getData(), {
						level4Code: l4Code
					});
					_possibleApprovers = _possibleApprovers.concat(_filteredApprovers);
				});
				if (_possibleApprovers.length > 0) {
					_possibleApprovers.splice(0, 1, {
						"code": "",
						"description": ""
					});
				}
				that.getView().getModel("possibleApproverModel").setData(_.uniqBy(_possibleApprovers, 'code'));
			} else {
				that.getView().getModel("possibleApproverModel").setData([]);
				that.getView().getModel("filterViewModel").setProperty("/possibleApproverCodes", "");
				that.getView().getModel("viewModel").setProperty("/enablePossibleApprover", false);
			}

		},
		_onApproverLevelSelectAll: function (oEvent) {
			let that = this;
			let _isChecked = oController.getView().getModel("filterViewModel").getProperty("/approverLevelAll");
			let _approverLevelArr = [];
			if (_isChecked) {
				_.forEach(oController.getView().getModel("approverLevelModel").getData(), function (_level) {
					_approverLevelArr.push(_level.code);
				});
			}
			oController.getView().getModel("filterViewModel").setProperty("/approverLevelCode", _approverLevelArr);
		},
		_onApprovalStatusSelectAll: function (oEvent) {
			let that = this;
			let _isChecked = oController.getView().getModel("filterViewModel").getProperty("/approvalStatusAll");
			let _approverStatusArr = [];
			if (_isChecked) {
				_.forEach(oController.getView().getModel("approvalStatusModel").getData(), function (_level) {
					_approverStatusArr.push(_level.code);
				});
			}
			oController.getView().getModel("filterViewModel").setProperty("/approvalStatusCodes", _approverStatusArr);
		},
		_onPossibleApproversSelectAll: function (oEvent) {
			let that = this;
			let _isChecked = oController.getView().getModel("filterViewModel").getProperty("/possibleApproversAll");
			let _possibleApprovers = [];

			if (_isChecked) {
				_.forEach(oController.getView().getModel("possibleApproverModel").getData(), function (_level) {
					_possibleApprovers.push(_level.code);
				});
			}
			oController.getView().getModel("filterViewModel").setProperty("/possibleApproverCodes", _possibleApprovers);
		},
		_onDownloadReport: function (oEvent) {
			let that = this;
			let oBundle = that.getView().getModel("i18n").getResourceBundle();
			let _selectedRow = _.reject(that.getView().getModel("approverLogModel").getData(), {
				"isRowSelected": false
			});
			if (_selectedRow.length > 0) {
				let _uniqueCatalog = _.uniqBy(_selectedRow, 'catalogId');
				let _catalogArray = [];
				_.forEach(_uniqueCatalog, function (unique) {
					_catalogArray.push({
						"catalogId": unique.catalogId
					});
				});
				let _results = [];
				that._fetchCatalogDetails(_catalogArray).then(function (oSuccess) {
					_.forEach(oSuccess.__batchResponses, function (oResponse) {
						if (_.has(oResponse, 'body')) {
							_results = _.concat(_results, JSON.parse(oResponse.body).d.results);
						}
					});

					_.forEach(_results, function (obj) {
						obj.catalogIDSort = Number(obj.Catalogue_Number);
						obj.itemNoSort = Number(obj.Catalogue_Item_Number);
						obj.catalogId = obj.Catalogue_Number;
						obj.catalogDescription = obj.Catalogue_Description;
						obj.catalogName = obj.Catalogue_Name;
						obj.itemNo = obj.Catalogue_Item_Number;
						obj.mainVendor = obj.Main_Vendor;
						obj.mainVendorName = _.find(oController.getView().getModel("supplierModel").getData(), {
							"Supplier": obj.Main_Vendor
						}) ? _.find(oController.getView().getModel("supplierModel").getData(), {
							"Supplier": obj.Main_Vendor
						}).SupplierName : obj.Main_Vendor;
						obj.articleCode = obj.Article_Number;
						obj.articleDescription = obj.Article_description;
						obj.articleType = obj.Article_type;
						obj.status = obj.Catalogue_Status;
						obj.level1Code = obj.Level1_Code;
						obj.level1Description = obj.Level1_Text;
						obj.level2Code = obj.Level2_Code;
						obj.level2Description = obj.Level2_Text;
						obj.level3Code = obj.Level3_Code;
						obj.level3Description = obj.Level3_Text;
						obj.level4Code = obj.Level4_Code;
						obj.level4Description = obj.Level4_Text;
						obj.level5Code = obj.Level5_Code;
						obj.level5Description = obj.Level5_Text;
						obj.level6Code = obj.Level6_Code;
						obj.level6Description = obj.Level6_Text;

						obj.orderingUnit = obj.Order_unit;
						obj.baseUOM = obj.Base_unit;
						obj.minimumQuantity = obj.Minimum_Order_Quantity;
						obj.conversionFactor = obj.Conversion_factor;
						obj.shelfLife = obj.Shelf_Life;
						obj.storageCondition = obj.Storage_conditions;
						obj.manufacturerName = obj.Manufacturer_Name;
						obj.manufacturerProductCode = obj.Supplier_Article;
						obj.manufacturerVendorCode = obj.Manufacturer_number;
						obj.offVendorPrice = obj.Price;
						obj.currentPrice = obj.Current_Price;
						obj.offVendorPriceDisplay = obj.offVendorPrice !== null && obj.offVendorPrice !== "" ? Number(obj.offVendorPrice).toString() :
							"";
						obj.previousVendorPriceDisplay = obj.offVendorPrice !== null && obj.offVendorPrice !== "" ? Number(obj.offVendorPrice).toString() :
							"";
						obj.taxPercentage = obj.Tax_code;
						obj.contractPrice = obj.Price_Unit;
						obj.deliveryStartDate = obj.Delivery_Start_date !== null ? moment(obj.Delivery_Start_date, "YYYYMMDD").format(that.getConstants(
							"dateFormat")) : "";
						obj.deliveryEndDate = obj.Delivery_End_date !== null ? moment(obj.Delivery_End_date, "YYYYMMDD").format(that.getConstants(
							"dateFormat")) : "";
						obj.validFrom = moment(obj.Price_Start_Date, "YYYYMMDD").format(that.getConstants("dateFormat"));
						obj.validTo = moment(obj.Price_End_Date, "YYYYMMDD").format(that.getConstants("dateFormat"));
						obj.validFromDisplay = moment(moment(obj.Price_Start_Date)._d).format(that.getConstants("dateFormat"));
						obj.validToDisplay = moment(moment(obj.Price_End_Date)._d).format(that.getConstants("dateFormat"));

						obj.deliveryStartDateDisplay = obj.Delivery_Start_date !== null ? moment(moment(obj.Delivery_Start_date)._d).format(that.getConstants(
							"dateFormat")) : "";
						obj.deliveryEndDateDisplay = obj.Delivery_End_date !== null ? moment(moment(obj.Delivery_End_date)._d).format(that.getConstants(
							"dateFormat")) : "";

						obj.statusText = DataHelper._getStatusText(obj.Catalogue_Status, oController.getView().getModel("i18n"));

						obj.isAttachment = obj.Attachment_DMS === 'X';
						obj.isAttachmentDisplay = obj.Attachment_DMS === 'X' ? 'Yes' : "";
						obj.attachmentText = obj.Attachment_Message_Text;
						obj.changedOn = moment(obj.Changed_date, "YYYYMMDD").format(that.getConstants("dateFormat"));
						obj.changedBy = obj.Changed_name;

						obj.isClassification = obj.Classification_Created === 'X';
						obj.classificationText = obj.Classification_Message_Text;

						obj.isContractCreated = obj.Contract_Created === 'X';
						obj.contractText = obj.Contract_Message_Text;

						obj.createdBy = obj.Created_by;
						obj.createdOn = moment(obj.Created_date, "YYYYMMDD").format(that.getConstants("dateFormat"));
						obj.createdOnDisplay = moment(moment(obj.Created_date)._d).format(that.getConstants("dateFormat"));
						obj.dc = obj.DCs;
						obj.infoRecord = obj.Info_record;

						obj.isListing = obj.Listing_Created === 'X';
						obj.listingText = obj.Listing_Message_Text;

						obj.isMitsuiVendor = obj.Mitsui_JI ? 'Yes' : "";
						obj.isPriceChange = obj.Price_change === 'X' ? 'Yes' : "";
						obj.isTaggedArticle = obj.Tagged_Article ? 'Yes' : "";

						obj.oldArticleCode = obj.Old_article_number;
						obj.region = obj.Region;
						obj.tolerance = obj.Tolorence;
						obj.safetyStock = obj.Safety_stock;
						
						obj.Created_Date_01 = obj.Created_Date_01 === "" || obj.Created_Date_01 === null ? "" : moment(moment(obj.Created_Date_01)._d).format(that.getConstants("dateFormat"));
						obj.Created_Date_02 =  obj.Created_Date_02 === "" || obj.Created_Date_02 === null ? "" : moment(moment(obj.Created_Date_02)._d).format(that.getConstants("dateFormat"));
						obj.Created_Date_03 =  obj.Created_Date_03 === "" || obj.Created_Date_03 === null ? "" : moment(moment(obj.Created_Date_03)._d).format(that.getConstants("dateFormat"));
						obj.Created_Date_04 = obj.Created_Date_04 === "" || obj.Created_Date_04 === null ? "" :  moment(moment(obj.Created_Date_04)._d).format(that.getConstants("dateFormat"));
						obj.Created_Date_05 =  obj.Created_Date_05 === "" || obj.Created_Date_05 === null ? "" : moment(moment(obj.Created_Date_05)._d).format(that.getConstants("dateFormat"));

						obj.temperaturCondition = obj.Temperature_conditions;

						/*Format Data*/
						let categoryMasterData = that.getView().getModel("categoryMasterModel").getData();
						let _hierarchyArr = [];
						if (obj.level1Code !== "" && obj.level1Code !== undefined) {
							_hierarchyArr.push(obj.level1Code);
							obj.level1Description = _.find(that.getView().getModel("categoryMasterModel").getData(), {
								"l1Code": obj.level1Code
							}).l1Description;
						}
						if (obj.level2Code !== "" && obj.level2Code !== undefined) {
							_hierarchyArr.push(obj.level2Code);
							obj.level2Description = _.find(that.getView().getModel("categoryMasterModel").getData(), {
								"l2Code": obj.level2Code
							}).l2Description;
						}
						if (obj.level3Code !== "" && obj.level3Code !== undefined) {
							_hierarchyArr.push(obj.level3Code);
							obj.level3Description = _.find(that.getView().getModel("categoryMasterModel").getData(), {
								"l3Code": obj.level3Code
							}).l3Description;
						}
						if (obj.level4Code !== "" && obj.level4Code !== undefined) {
							_hierarchyArr.push(obj.level4Code);
							obj.level4Description = _.find(that.getView().getModel("categoryMasterModel").getData(), {
								"l4Code": obj.level4Code
							}).l4Description;
						}
						if (obj.level5Code !== "" && obj.level5Code !== undefined) {
							_hierarchyArr.push(obj.level5Code);
							obj.level5Description = _.find(that.getView().getModel("categoryMasterModel").getData(), {
								"l5Code": obj.level5Code
							}).l5Description;
						}
						if (obj.level6Code !== "" && obj.level6Code !== undefined) {
							_hierarchyArr.push(obj.level6Code);
							obj.level6Description = _.find(that.getView().getModel("categoryMasterModel").getData(), {
								"l6Code": obj.level6Code
							}).l6Description;
						}
						_hierarchyArr = _.without(_hierarchyArr, undefined);
						obj.hierarchy = _hierarchyArr.join("->");
						if (obj.articleType === "ZJNS") {
							obj.articleTypeText = "Non Food";
						} else {
							obj.articleTypeText = "Food";
						}
						//UOM Text
						if (obj.orderingUnit !== "" && obj.orderingUnit !== undefined) {
							let _orderingUnitObj = _.find(that.getView().getModel("unitOfMeasureModel").getData(), {
								"code": obj.orderingUnit
							});
							obj.orderingUnitText = _orderingUnitObj ? _orderingUnitObj.description : obj.orderingUnit;
						}
						if (obj.baseUOM !== "" && obj.baseUOM !== undefined) {
							let _baseUOMObj = _.find(that.getView().getModel("unitOfMeasureModel").getData(), {
								"code": obj.baseUOM
							});
							obj.baseUOMText = _baseUOMObj ? _baseUOMObj.description : obj.baseUOM;
						}
						// if (obj.temperatureCondition !== "" && obj.temperatureCondition !== undefined) {
						// 	obj.temperatureConditionText = _.find(that.getView().getModel("temperatureConditionsModel").getData(), {
						// 		"code": obj.temperatureCondition
						// 	}).description;
						// }

						if (obj.tolerance !== "" && obj.tolerance !== undefined) {
							if (that.getView().getModel("toleranceModel") && that.getView().getModel("toleranceModel").getData().length > 0) {
								obj.toleranceText = _.find(that.getView().getModel("toleranceModel").getData(), {
									"code": obj.tolerance
								}).description;
							} else {
								obj.toleranceText = obj.tolerance;
							}
						}

						if (obj.manufacturerVendorCode !== "" && obj.manufacturerVendorCode !== undefined) {
							obj.manufacturerVendorCode = Number(obj.manufacturerVendorCode).toString();
						}
						if (obj.storageCondition !== "" && obj.storageCondition !== undefined) {
							obj.storageConditionText = _.find(that.getView().getModel("storageConditionsModel").getData(), {
								"code": obj.storageCondition
							}).description;
						}
						//Contract Price
						if (obj.contractPrice !== "" && obj.contractPrice !== undefined) {
							let _contractPriceObj = _.find(that.getView().getModel("contractPriceModel").getData(), {
								"code": obj.contractPrice.toString()
							});
							if (_contractPriceObj) {
								obj.contractPriceText = _contractPriceObj.description;
							} else {
								obj.contractPriceText = "";
							}

						}
						if (obj.taxPercentage !== "" && obj.taxPercentage !== undefined) {
							if (that.getView().getModel("taxModel") && that.getView().getModel("taxModel").getData().length > 0) {
								obj.taxPercentageText = _.find(that.getView().getModel("taxModel").getData(), {
									"code": obj.taxPercentage
								}).description;
							} else {
								obj.taxPercentageText = obj.taxPercentage;
							}
						}
						//Attributes Text

						_.forEach(oController.getView().getModel("attributesModel").getData(), function (attributes) {
							if (obj.hasOwnProperty(attributes['attributeKey'])) {
								if (attributes["type"] === "Select") {
									let _attributeValue = obj[attributes['attributeKey']];
									if (_attributeValue !== "") {
										let _objectValue = _.isNaN(Number(_attributeValue)) ? _attributeValue : Number(_attributeValue).toString();
										obj[attributes['attributeKey'] + "TEXT"] = _.find(attributes.dataValues, {
											code: _objectValue
										}) ? _.find(attributes.dataValues, {
											code: _objectValue
										}).description : _objectValue;
									} else {
										obj[attributes['attributeKey'] + "TEXT"] = obj[attributes['attributeKey']];
									}
								} else if (attributes["type"] === "MultiSelect") {
									let _attributeValue = obj[attributes['attributeKey']];
									let _attributeText = [];

									_.forEach(_attributeValue, function (attributeValue) {
										if (_.find(attributes.dataValues, {
												code: attributeValue
											})) {
											_attributeText.push(_.find(attributes.dataValues, {
												code: attributeValue
											}).description);
										}
									});
									obj[attributes['attributeKey'] + "TEXT"] = _attributeText.join(",");
								} else {
									obj[attributes['attributeKey'] + "TEXT"] = obj[attributes['attributeKey']];
								}
							}
						});

						oController._convertValuesForExcel("COUNTRY_OF_ORIGIN", obj);
						oController._convertValuesForExcel("PROCESS_OF_ORIGIN", obj);
					});
					if (_results.length > 0) {
						_results = that._formatCommentsData(_results);
						_results = _.orderBy(_results, ['catalogIDSort', 'itemNoSort'], ['asc', 'asc'])
						oController._onDownloadExcel(_results);
					}

				}, function (oError) {

				});
			} else {
				let oBundle = that.getView().getModel("i18n").getResourceBundle();
				sap.m.MessageBox.show(oBundle.getText("vdmreport.validationSelectOneDownload"), {
					title: oBundle.getText("vdmreport.lblWarning")
				});
			}
		},
		_onViewDetails: function () {
			let that = this;
			let oBundle = that.getView().getModel("i18n").getResourceBundle();
			let _selectedRow = _.reject(that.getView().getModel("approverLogModel").getData(), {
				"isRowSelected": false
			});

			if (window.localStorage.getItem("SEARCHPARAM")) {
				let _searchArray = JSON.parse(window.localStorage.getItem("SEARCHPARAM"));
				_searchArray["SEARCHDATA"] = that.getView().getModel("approverLogModel").getData();
				_searchArray["POSSIBLEAPPROVERMODEL"] = that.getView().getModel("possibleApproverModel").getData();
				window.localStorage.setItem("SEARCHPARAM", JSON.stringify(_searchArray));
			}

			if (_selectedRow.length > 0) {
				let _uniqueCatalog = _.uniqBy(_selectedRow, 'catalogId');
				let _catalogArray = [];
				_.forEach(_uniqueCatalog, function (unique) {
					_catalogArray.push({
						"catalogId": unique.catalogId
					});
				});
				window.localStorage.setItem(objectHash(_catalogArray), JSON.stringify(_catalogArray));
				that.oRouter.navTo("displayDetails", {
					catalogHash: objectHash(_catalogArray)
				}, false);
			} else {
				let oBundle = that.getView().getModel("i18n").getResourceBundle();
				sap.m.MessageBox.show(oBundle.getText("vdmreport.validationSelectOne"), {
					title: oBundle.getText("vdmreport.lblWarning")
				});
			}

		},
		_onShowWFStatus: function (oEvent) {
			let that = this;
			let _object = oEvent.getSource().getBindingContext("approverLogModel").getObject();
			let _sPath = oEvent.getSource().mBindingInfos.text.binding.sPath;
			let _key = "";
			console.log(_sPath);
			switch (_sPath) {
			case "level01Status":
				_key = "approverLog01";
				break;
			case "level02Status":
				_key = "approverLog02";
				break;
			case "level03Status":
				_key = "approverLog03";
				break;
			case "level04Status":
				_key = "approverLog04";
				break;
			case "level05Status":
				_key = "approverLog05";
				break;
			}
			let _workFlowObject = _object[_key];
			that._getWorkflowDetails(_workFlowObject).openBy(oEvent.getSource());
		},
		_onRowSelected: function (oEvent) {
			let _selectedIndex = oEvent.getParameter("rowIndex");
			if (_selectedIndex < 0) {
				_.forEach(oEvent.getSource().getModel("approverLogModel").getData(), function (obj) {
					obj.isRowSelected = false;
				})

			} else {
				if (_selectedIndex === 0 && oEvent.getParameter("selectAll")) {
					_.forEach(oEvent.getParameter("rowContext").getModel("approverLogModel").getData(), function (obj) {
						obj.isRowSelected = true;
					})
				} else {
					let _selectedRowObject = oEvent.getParameter("rowContext").getModel("approverLogModel").getData()[_selectedIndex];
					if (oEvent.getSource().getSelectedIndices().indexOf(_selectedIndex) !== -1) {
						_.find(oController.getView().getModel("approverLogModel").getData(), {
							"uniqueKey": _selectedRowObject.uniqueKey
						}).isRowSelected = true;
					} else {
						_.find(oController.getView().getModel("approverLogModel").getData(), {
							"uniqueKey": _selectedRowObject.uniqueKey
						}).isRowSelected = false;
					}
				}
			}
			oController.getView().getModel("approverLogModel").refresh();
		},
		_onLevel4Change: function (oEvent) {
			let that = this;
			if (_.isArray(that.getView().getModel("filterViewModel").getProperty("/level4Code")) &&
				!_.isEmpty(that.getView().getModel("filterViewModel").getProperty("/level4Code"))) {
				that.getView().getModel("viewModel").setProperty("/enablePossibleApprover", true);

				let _possibleApprovers = [];
				that.getView().getModel("possibleApproverModel").setData([]);
				_.forEach(that.getView().getModel("filterViewModel").getProperty("/level4Code"), function (l4Code) {
					let _filteredApprovers = _.filter(that.getView().getModel("doaModel").getData(), {
						level4Code: l4Code
					});
					_possibleApprovers = _possibleApprovers.concat(_filteredApprovers);
				});
				if (_possibleApprovers.length > 0) {
					_possibleApprovers.splice(0, 1, {
						"code": "",
						"description": ""
					});
				}
				that.getView().getModel("possibleApproverModel").setData(_.uniqBy(_possibleApprovers, 'code'));
			} else {
				that.getView().getModel("possibleApproverModel").setData([]);
				that.getView().getModel("filterViewModel").setProperty("/possibleApproverCodes", "");
				that.getView().getModel("viewModel").setProperty("/enablePossibleApprover", false);
			}
		},
		_onDownloadExcel: function (_data) {
			let that = this;
			let oBundle = that.getView().getModel("i18n").getResourceBundle();
			let _language1 = sap.ui.getCore().getConfiguration().getLanguage().split("-")[0].toUpperCase();
			let _title = _language1.substr(0, 1) === 'E' ? 'VDM - Catalogue Log' : 'VDM-アーティクルマスター';

			var _xlsxData = [];
			let _headerColumns = [];

			let attributesModel = that.getView().getModel("attributesModel");
			// let attributesData = _.filter(attributesModel.getData(), {
			// 	'isVendorVisible': true
			// });
			let attributesData = attributesModel.getData();
			let _headerKeyValue = DataHelper._downloadKeyValueTemplateDownload(attributesData, 1);

			let _columnObj = {};
			_.forEach(_headerKeyValue, function (headerKeyVal) {
				if (headerKeyVal.isi18n) {
					let _text = oBundle.getText(headerKeyVal.value);
					_columnObj[_text] = "";
				}
			});
			_.forEach(_data, function (obj) {
				_columnObj = {};
				_.forEach(_headerKeyValue, function (headerKeyVal) {
					if (headerKeyVal.isi18n) {
						let _text = oBundle.getText(headerKeyVal.value);
						_columnObj[_text] = obj[headerKeyVal.key];
					} else {
						_columnObj[headerKeyVal.value] = _.has(obj, headerKeyVal.key + "TEXT") ? obj[headerKeyVal.key + "TEXT"] : obj[headerKeyVal.key];
					}
				});
				_headerColumns.push(_columnObj);
			});
			var workBook = function workBook() {
				if (!(this instanceof workBook)) return new workBook();
				this.sheetNames = [];
				this.sheets = {};
			}
			var wb = workBook();
			wb.sheetNames.push(_title);
			var sheet_from_array_of_arrays = function sheet_from_array_of_arrays(data, opts) {
				let ws = {};
				let range = {
					s: {
						c: 10000000,
						r: 10000000
					},
					e: {
						c: 0,
						r: 0
					}
				};
				for (let r = 0; r != data.length; ++r) {
					let obj = data[r];
					let c = 0;
					for (const key of Object.keys(obj)) {
						let cell = {
							v: obj[key]
						};
						if (cell.v == null) continue;
						var cell_ref = XLSX.utils.encode_cell({
							c: c,
							r: r
						});
						ws[cell_ref] = cell;
						c++;
					}
				}
				if (range.s.c < 10000000) ws['!ref'] = XLSX.utils.encode_range(range);
				return ws;
			}
			let ws = sheet_from_array_of_arrays(_headerColumns);
			wb.sheets[_title] = ws;
			let ws1 = XLSX.utils.json_to_sheet(_headerColumns);
			for (let key in ws1) {
				if (key[0] === "!") continue;
				ws1[key].s = {
					fill: {
						fgColor: {
							rgb: "FF51C751"
						}
					},
					patternType: 'solid',
					fgColor: {
						theme: 8,
						tint: 0.39999755851924192,
						rgb: '9ED2E0'
					},
					font: {
						sz: 14,
						bold: true,
						color: "#FF00FF"
					},
					bgColor: {
						indexed: 64
					}
				}
			}
			let wb1 = XLSX.utils.book_new();
			XLSX.utils.book_append_sheet(wb1, ws1, "Template");
			var wbout = XLSX.write(wb1, {
				bookType: 'xlsx',
				type: 'binary'
			});
			var s2ab = function s2ab(s) {
				var buf = new ArrayBuffer(s.length);
				var view = new Uint8Array(buf);
				for (var i = 0; i != s.length; ++i) view[i] = s.charCodeAt(i) & 0xFF;
				return buf;
			};
			saveAs(new Blob([s2ab(wbout)], {
				type: "application/octet-stream"
			}), _title + ".xlsx");

		},
		_onDateRangeChange: function (oEvent) {
			let that = this;
			that.getView().getModel("filterViewModel").setProperty("/creationFromDate", _.isDate(oEvent.getParameter("from")) ? oEvent.getParameter(
				"from") : null);
			that.getView().getModel("filterViewModel").setProperty("/creationToDate", _.isDate(oEvent.getParameter("to")) ? oEvent.getParameter(
				"to") : null);

		},
		/*Data Load Functions*/
		_onLoadData: function () {
			let that = this;
			let oBundle = that.getView().getModel("i18n").getResourceBundle();
			that.showBusyIndicator();
			let viewModel = new JSONModel();
			let expandEntities = [];
			Promise.all([
				that._callValueHelp("/ZI_VDMMerchandiseCategories_IN", {
					'Language': oController.getConstants("language2")
				}, expandEntities, true),
				that._callValueHelp("/ZI_MM_A_VDM_DOA_IN", {}, expandEntities, true),
				that._callValueHelp("/I_CompanyCodeStdVH", {}, expandEntities, true), //Company Code
				that._callValueHelp("/I_Storageconditiontext", {
					'Language': oController.getConstants("language2")
				}, expandEntities, true),
				that._callValueHelp("/ZI_VDM_SUPPLIER_PARTFUNC", { //I_SupplierPartnerFunc
					'PartnerFunction': 'ZD',
					'PurchasingOrganization': 'JP10'
				}, expandEntities, true),
				that._callValueHelp("/I_Tempindcndntext", {
					'Language': oController.getConstants("language2") //'EN'
				}, expandEntities, true),
				that._callValueHelp("/I_TripUnitOfMeasureVH", {
					'Language': oController.getConstants("language2") //'EN'
				}, expandEntities, true),
				that._callValueHelp("/ZI_VDMMerchandiseCategories_IN", {
					'Language': oController.getConstants("language2")
				}, expandEntities, true),
				that._callValueHelp("/ZI_VDM_SUPPLIER_PARTFUNC", { //I_Supplier_VH
					'PartnerFunction': 'ZD',
					'PurchasingOrganization': 'JP10'
				}, expandEntities, true),
				that._callValueHelp("/ZI_ZPARAM", {
					'ObjectName': 'ZMM_A_VDM_UOM',
					'Variable1': 'JP',
					'Variable3': oController.getConstants("language1")
				}, expandEntities, true),
				//that._callValueHelp("/I_UnitOfMeasure", {}, expandEntities, true),
				that._callValueHelp("/I_Country", {
					'Country': that.getConstants("countryCode")
				}, expandEntities, true),
				that._callValueHelp("/ZI_ZPARAM", {
					'ObjectName': 'DC_JAPAN_F4',
					'Variable2': sap.ui.getCore().getConfiguration().getLanguage().toString().toLowerCase().indexOf("en") !== -1 ? '' : 'J'
				}, expandEntities, true),
				that._callValueHelp("/I_Supplier", {
					'Country': 'JP'
				}, expandEntities, true),
				that._callValueHelp("/ZI_ZPARAM", {
					'ObjectName': 'ZMM_A_VDM_BRANCH',
					'Variable1': 'JP'
				}, expandEntities, true),
				/*BOC - Region*/
				that._callValueHelp("/ZI_ZPARAM", {
					'ObjectName': 'ZMM_A_VDM_REGION',
					'Variable1': 'JP',
					'Variable3': oController.getConstants("language1")
				}, expandEntities, true),
				/*EOC - Region*/
				that._loadAttributes(),
				that._callValueHelp("/ZI_ZPARAM", {
					'ObjectName': 'ZMM_A_VDM_VEND_TYPE',
					'Variable1': 'JP',
					'Variable4': oController.getConstants("language1")
				}, expandEntities, true),
				that._callValueHelp("/ZI_ZPARAM", {
					'ObjectName': 'ZMM_A_VDM_PRICELEVEL',
					'Variable1': 'JP',
					'Variable2': oController.getConstants("language1") //'E'
				}, expandEntities, true),
				that._callValueHelp("/P_USER_ADDR", {

				}, expandEntities, true),
				that._callValueHelp("/ZI_ZPARAM", {
					'ObjectName': 'ZMM_A_VDM_TOLERANCE',
					'Variable1': 'JP',
					'Variable3': oController.getConstants("language1")
				}, expandEntities, true),
			]).then(function (oSuccess) {
				for (let i = 0; i < 20; i++) {
					_.forEach(oSuccess[i].results, function (obj) {
						switch (i) {
						case 0:
							obj.l1Code = obj.MerchandiseCodeL1;
							obj.l2Code = obj.MerchandiseCodeL2;
							obj.l3Code = obj.MerchandiseCodeL3;
							obj.l4Code = obj.MerchandiseCodeL4;
							obj.l5Code = obj.MerchandiseCodeL5;
							obj.l6Code = obj.MerchandiseCode;
							obj.l1Description = obj.MerchandiseCategoryL1;
							obj.l2Description = obj.MerchandiseCategoryL2;
							obj.l3Description = obj.MerchandiseCategoryL3;
							obj.l4Description = obj.MerchandiseCategoryL4;
							obj.l5Description = obj.MerchandiseCategoryL5;
							obj.l6Description = obj.MerchandiseCategory;
							obj.merchandiseCategory = obj.MerchandiseCategory;
							break;
						case 1:
							obj.level4Code = obj.Level4_Code;
							obj.code = obj.Approver;
							obj.description = obj.Approver_Name;
							break;
						case 2:
							obj.code = obj.CompanyCode;
							obj.description = obj.CompanyCodeName;
							break;
						case 3:
							obj.code = obj.StorageConditions;
							obj.description = obj.StorageConditionName;
							break;
						case 4:
							break;
						case 5:
							obj.code = obj.TemperatureConditionInd;
							obj.description = obj.TemperatureConditionIndName;
							break;
						case 6:
							obj.code = obj.TicketUnitOfMeasure;
							obj.description = obj.TicketUnitOfMeasureDescription;
							break;
						case 7:
							obj.l1Code = obj.MerchandiseCodeL1;
							obj.l2Code = obj.MerchandiseCodeL2;
							obj.l3Code = obj.MerchandiseCodeL3;
							obj.l4Code = obj.MerchandiseCodeL4;
							obj.l5Code = obj.MerchandiseCodeL5;
							obj.l6Code = obj.MerchandiseCode;
							obj.l1Description = obj.MerchandiseCategoryL1;
							obj.l2Description = obj.MerchandiseCategoryL2;
							obj.l3Description = obj.MerchandiseCategoryL3;
							obj.l4Description = obj.MerchandiseCategoryL4;
							obj.l5Description = obj.MerchandiseCategoryL5;
							obj.l6Description = obj.MerchandiseCategory;
							obj.merchandiseCategory = obj.MerchandiseCategory;
							break;
						case 8:
							obj.supplierCode = obj.Supplier;
							obj.supplierName = obj.SupplierName;
							break;
						case 9:
							//obj.code = obj.UnitOfMeasureSAPCode;
							//obj.description = obj.UnitOfMeasure_Text;
							obj.code = obj.Variable2;
							obj.description = obj.Value;
							break;
						case 10:
							obj.countryCode = obj.Country;
							obj.countryText = obj.Country_Text;
							obj.currency = obj.CountryCurrency;
							obj.taxCalculationProcedure = obj.TaxCalculationProcedure;
							break;
						case 11:
							obj.code = obj.Variable1;
							obj.description = obj.Value;
							obj.language = obj.Variable2;
							obj.objectName = obj.ObjectName;
							obj.isSelected = false;
							break;
						case 12:
							obj.branchCode = obj.Supplier;
							obj.branchName = obj.SupplierName;
							obj.sortField = obj.SortField;
							break;
						case 13:
							obj.isShowBranchHO = obj.Value === 'X';
							obj.isShowBranchHOZParam = obj.Value === 'X';
							break;
						case 14:
							obj.codeFormatted = obj.Variable4;
							obj.code = UIHelper.padWithZeros(obj.Variable4, 2);
							obj.description = obj.Value;
							break;
						case 15:
							break;
						case 16:
							obj.altSupplierCode = obj.Variable3;
							obj.accountGroup = obj.Variable2;
							obj.altSupplierName = obj.Value;
							break;
						case 17:
							obj.codeFormatted = obj.Variable3;
							obj.code = obj.Variable3; //UIHelper.padWithZeros(obj.Variable3,2);
							obj.description = obj.Value;
							break;
						case 18:
							obj.code = obj.bname;
							obj.description = obj.NAME_TEXTC;
							break;
						case 19:
							obj.code = obj.Variable2;
							obj.description = obj.Value;
							break;
						}
					});
					switch (i) {
					case 0:
						viewModel.setProperty("/categories", oSuccess[i].results);

						let level3Data = _.cloneDeep(_.uniqBy(oSuccess[i].results, 'l3Code'));
						let level4Data = _.cloneDeep(_.uniqBy(oSuccess[i].results, 'l4Code'));
						_.forEach(level3Data, function (obj) {
							obj.code = obj.l3Code;
							obj.description = obj.l3Description;
						});
						_.forEach(level4Data, function (obj) {
							obj.code = obj.l4Code;
							obj.description = obj.l4Description;
						});
						that.getView().getModel("level4Model").setData(level4Data);
						let categoryMasterModel = new JSONModel();
						categoryMasterModel.setData(oSuccess[i].results);
						that.getView().setModel(categoryMasterModel, "categoryMasterModel");
						break;
					case 1:
						that.getView().getModel("doaModel").setData(oSuccess[i].results);
						that._setDefaultSearchParam(oSuccess[i].results);
						break;
					case 2:
						viewModel.setProperty("/companyCode", oSuccess[i].results);
						that.createLocalModel("companyCodeModel", oSuccess[i].results);
						break;
					case 3:
						viewModel.setProperty("/storageConditions", oSuccess[i].results);
						that.createLocalModel("storageConditionsModel", oSuccess[i].results);
						break;
					case 4:
						let _supplier = _.find(oSuccess[i].results, {
							"Supplier": oController.getConstants('supplier') //that._supplierCode
						});
						let _supplierList = [];
						_supplierList = oSuccess[i].results;
						_.forEach(_supplierList, function (supplier) {
							supplier.supplierCode = supplier.Supplier;
						});
						viewModel.setProperty("/supplier", _supplierList);
						that.createLocalModel("supplierModel", _supplierList);
						break;
					case 5:
						viewModel.setProperty("/temperatureConditions", oSuccess[i].results);
						that.createLocalModel("temperatureConditionsModel", oSuccess[i].results);
						break;
					case 6:
						viewModel.setProperty("/unitOfMeasureOld", oSuccess[i].results);
						that.createLocalModel("unitOfMeasureOldModel", oSuccess[i].results);
						break;
					case 7:
						viewModel.setProperty("/categories", oSuccess[i].results);
						let level1Data = _.uniqBy(oSuccess[i].results, 'l1Code');
						_.forEach(level1Data, function (obj) {
							obj.code = obj.l1Code;
							obj.description = obj.l1Description;
						});
						that.getView().getModel("level1Model").setData(level1Data);
						let categoryMasterTotalModel = new JSONModel();
						categoryMasterTotalModel.setData(oSuccess[i].results);
						that.getView().setModel(categoryMasterTotalModel, "categoryMasterTotalModel");
						break;
					case 8:
						_.forEach(that.getView().getModel("supplierModel").getData(), function (supplier) {
							supplier.supplierName = _.find(oSuccess[i].results, {
								'supplierCode': supplier.supplierCode
							}).supplierName;

							supplier.accountGroup = _.find(oSuccess[i].results, {
								'supplierCode': supplier.supplierCode
							}).SupplierAccountGroup;
						});
						that.getView().getModel("supplierModel").setData(that.getView().getModel("supplierModel").getData());
						break;
					case 9:
						viewModel.setProperty("/unitOfMeasure", oSuccess[i].results);
						that.createLocalModel("unitOfMeasureModel", oSuccess[i].results);
						break;
					case 10:
						viewModel.setProperty("/countryConstant", oSuccess[i].results);
						that.createLocalModel("countryConstantModel", oSuccess[i].results);
						that._loadTaxCode(oSuccess[i].results[0].taxCalculationProcedure).then(function (oSuccess) {
							_.forEach(oSuccess.results, function (obj) {
								obj.code = obj.TaxCode;
								obj.description = obj.TaxCode_Text;
							});
							oController.createLocalModel("taxModel", oSuccess.results);
						}, function (oError) {

						});
						break;
					case 11:
						viewModel.setProperty("/dc", oSuccess[i].results);
						that.createLocalModel("dcModel", oSuccess[i].results);
						break;
					case 12:
						that.getView().getModel("branchMasterModel").setData(oSuccess[i].results);
						break;
					case 13:
						that.getView().getModel("displayModel").setProperty("/isShowBranchHO", oSuccess[i].results[0].isShowBranchHO);
						that.getView().getModel("displayModel").setProperty("/isShowBranchHOZParam", oSuccess[i].results[0].isShowBranchHOZParam);
						break;
					case 14:
						that.getView().getModel("regionModel").setData(oSuccess[i].results);
						break;
					case 15:
						_.forEach(oSuccess[i].results, function (obj) {
							obj.sectionId = obj.ATKLA;
							obj.sectionName = obj.ATKLT;
							obj.sectionOrder = obj.Sort;
							obj.isVendorVisible = obj.Vendor === 'X';
							obj.isBuyerVisible = obj.Buyer === 'X';
							obj.columns = Number(obj.Column);
							obj.isRequired = obj.Required === 'X';
							obj.dataLength = Number(obj.Datalength.trim());

							obj.isDefaultValue = obj.Default === 'X';
							obj.isRequiredNonFood = obj.CN_Required === 'X';
							obj.isDefaultValueNonFood = obj.CN_Default === 'X';
							obj.isOnlyNonFood = obj.IsOnlyForNonFood === 'X';
							obj.isMultiple = obj.IsMultiple === 'X';
						});

						let _uniqueAttributes = _.uniqBy(oSuccess[i].results, 'NameChar');
						let _dataArray = [];
						_.forEach(_uniqueAttributes, function (uniqAttribute) {
							let _object = {};
							_object["attributeKey"] = uniqAttribute.NameChar;
							_object["attributeText"] = uniqAttribute.DescrChar;
							let _objectValues = _.filter(oSuccess[i].results, {
								'NameChar': uniqAttribute.NameChar
							});
							let _arr = [];
							if (_objectValues.length > 0) {
								_.forEach(_objectValues, function (objectValue) {
									if (objectValue["CharValue"] !== "") {
										_arr.push({
											code: objectValue["CharValue"],
											description: objectValue["DescrCvalLong"],
											isDefault: objectValue["Default"] === 'X',
											isDefaultValueNonFood: objectValue["CN_Default"] === 'X',
											isOnlyNonFood: objectValue["IsOnlyForNonFood"] === 'X'
										});
									}
								});
							}
							_object.type = UIHelper.getDataInViewType(_arr.length, uniqAttribute.isMultiple);
							_object.dataValues = _arr.length > 0 ? _arr : "";
							_object.panelType = UIHelper.getDataInWhichPanel(_object.attributeKey);

							//New Data Params
							_object.sectionId = uniqAttribute.sectionId;
							_object.sectionName = uniqAttribute.sectionName;
							_object.sectionOrder = uniqAttribute.sectionOrder;
							_object.isVendorVisible = uniqAttribute.isVendorVisible;
							_object.isBuyerVisible = uniqAttribute.isBuyerVisible;
							_object.columns = Number(uniqAttribute.columns);
							_object.isRequired = uniqAttribute.isRequired;
							_object.isRequiredNonFood = uniqAttribute.isRequiredNonFood;
							_object.isOnlyNonFood = uniqAttribute.isOnlyNonFood;
							_object.dataType = uniqAttribute.Datatype === "NUM" ? 'Number' : 'Text';

							_dataArray.push(_object);
						});
						let attributesModel = new JSONModel();
						attributesModel.setData(_dataArray);
						that.getView().setModel(attributesModel, "attributesModel");
						break;
					case 16:
						viewModel.setProperty("/typeOfOrderModel", oSuccess[i].results);
						that.createLocalModel("typeOfOrderModel", oSuccess[i].results);

						_.forEach(that.getView().getModel("supplierModel").getData(), function (supplier) {
							supplier.supplierName = _.find(oSuccess[i].results, {
								'accountGroup': supplier.accountGroup
							}).altSupplierName;
						});
						that.getView().getModel("supplierModel").setData(that.getView().getModel("supplierModel").getData());

						break;
					case 17:
						//debugger;
						that.getView().getModel("contractPriceModel").setData(oSuccess[i].results);
						break;
					case 18:
						that.createLocalModel("userMasterModel", oSuccess[i].results);
						break;
					case 19:
						viewModel.setProperty("/tolerance", oSuccess[i].results);
						oSuccess[i].results = _.sortBy(oSuccess[i].results, 'code');
						let _blankObjTolerance = {
							"code": undefined,
							"description": ""
						};
						oSuccess[i].results.splice(0, 0, _blankObjTolerance);

						that.createLocalModel("toleranceModel", oSuccess[i].results);
						break;
					}
				}
				that.hideBusyIndicator();
			}, function (oError) {
				that.hideBusyIndicator();
			});
		},
		_callValueHelp: function (sPath, filters, expandEntities, isQuery) {
			var that = this;
			return new Promise(function (fnResolve, fnReject) {
				let _filters = filters;
				let _expandEntities = expandEntities;
				let _sPath = "";
				if (isQuery) {
					_sPath = UIHelper.generateURL(sPath, null, Object.keys(_filters).length > 0 ? _filters : null, false, false, _expandEntities,
						_expandEntities.length > 0, false);
				} else {
					_sPath = UIHelper.generateURL(sPath, _filters, null, false, false, _expandEntities, _expandEntities.length > 0, false);
				}
				var oModel = new sap.ui.model.odata.ODataModel(that.vendorPortalUrl, true);
				oModel.read(_sPath, null, null, null, function (oData, oResponse) {
					fnResolve(oData);
				}, function (oError) {
					fnReject(oError);
				});
			});
		},
		_loadAttributes: function () {
			var that = this;
			return new Promise(function (fnResolve, fnReject) {
				var oModel = new sap.ui.model.odata.ODataModel(that.vendorPortalUrl, true);
				oModel.read("/GET_CHARACTERISTICS_VALUESSet", null, null, null, function (oData, oResponse) {
					fnResolve(oData);
				}, function (err) {
					fnReject(oError);
				});
			});
		},
		loadCatalogDetails: function (_catalogArray) {
			let that = this;
			that.showBusyIndicator();
			return new Promise(function (fnResolve, fnReject) {
				let _filters = {};
				let url = "/ZMM_VDM_CDS_REPORT_IN";
				url += '?$filter=';
				_.forEach(_catalogArray, function (catalog, idx) {
					if (idx > 0) {
						url += encodeURIComponent(' or ');
					}
					url += 'Catalogue_Number' + encodeURIComponent(" eq '" + catalog.catalogId) + "'";
				});

				let _sPath = url;
				var oModel = new sap.ui.model.odata.ODataModel(that.vendorPortalUrl, true);
				oModel.read(_sPath, null, null, null, function (oData, oResponse) {
					that.hideBusyIndicator();
					fnResolve(oData);
				}, function (oError) {
					that.hideBusyIndicator();
					fnReject(oError);
				});
			});
		},
		_loadTaxCode: function (_taxCalculationProcedure) {
			var that = this;
			return new Promise(function (fnResolve, fnReject) {
				let _filters = {
					"TaxCalculationProcedure": _taxCalculationProcedure
				}
				let _expandEntities = [];
				let _sPath = UIHelper.generateURL("/I_TaxCode", null, _filters, false, false, _expandEntities, _expandEntities.length > 0, false);;
				var oModel = new sap.ui.model.odata.ODataModel(that.vendorPortalUrl, true);
				oModel.read(_sPath, null, null, null, function (oData, oResponse) {
					fnResolve(oData);
				}, function (err) {
					fnReject(oError);
				});
			});
		},
		_fetchApprovalLogNew: function () {
			let that = this;
			that.showBusyIndicator();
			let oBundle = that.getView().getModel("i18n").getResourceBundle();
			let _msg = [];
			let _filterModel = that.getView().getModel("filterViewModel");

			if (_filterModel.getProperty("/catalogNumber") === "") {
				if (_filterModel.getProperty("/level4Code") === "" || _filterModel.getProperty("/level4Code") === null) {
					_msg.push(oBundle.getText("vdmreport.validationNotBlank", oBundle.getText("vdmreport.lblL4")));
				}
				if (_filterModel.getProperty("/approverLevelCode") === "" || _filterModel.getProperty("/approverLevelCode") === null) {
					_msg.push(oBundle.getText("vdmreport.validationNotBlank", oBundle.getText("vdmreport.lblApproverLevel")));
				}
				if (_filterModel.getProperty("/approvalStatusCodes") === "" || _filterModel.getProperty("/approvalStatusCodes") === null ||
					_filterModel.getProperty("/approvalStatusCodes").length === 0) {
					_msg.push(oBundle.getText("vdmreport.validationNotBlank", oBundle.getText("vdmreport.lblStatus")));
				}
			}

			if (_msg.length > 0) {
				that.hideBusyIndicator();
				sap.m.MessageBox.show(_msg.join('\r\n'), {
					title: oBundle.getText("vdmreport.lblWarning")
				});
				return;
			}

			let _urlParams = {};
			let url = "/ZI_MM_A_VDM_LOG_MERGE_IN";
			let _isFilter = true;
			let _filterCount = 0;

			let _searchArray = {};
			_searchArray["catalogNumber"] = _filterModel.getProperty("/catalogNumber");
			_searchArray["level4Code"] = _filterModel.getProperty("/level4Code");
			_searchArray["approvalStatusCodes"] = _filterModel.getProperty("/approvalStatusCodes");
			_searchArray["approverLevelCode"] = _filterModel.getProperty("/approverLevelCode");
			_searchArray["possibleApproverCodes"] = _filterModel.getProperty("/possibleApproverCodes");
			window.localStorage.setItem("SEARCHPARAM", JSON.stringify(_searchArray));

			if (_filterModel.getProperty("/catalogNumber") === "" &&
				_filterModel.getProperty("/level4Code") === "" &&
				_filterModel.getProperty("/approvalStatusCodes") === "" &&
				_filterModel.getProperty("/approverLevelCode") === "" &&
				_filterModel.getProperty("/possibleApproverCodes") === "") {
				_isFilter = false;
			}
			if (_isFilter) {
				url += '?$filter=';
			}

			if (_filterModel.getProperty("/catalogNumber") !== "") {
				_filterCount++;
				url += "(";
				url += 'Catalogue_Number' + encodeURIComponent(" eq '" + _filterModel.getProperty("/catalogNumber")) + "'";
				url += ")";
			}

			if (_.isArray(_filterModel.getProperty("/level4Code")) && !_.isEmpty(_filterModel.getProperty("/level4Code"))) {

				let level4Codes = _filterModel.getProperty("/level4Code");
				if (level4Codes[0] === "") {
					level4Codes = level4Codes.shift();
				}
				if (level4Codes.length > 0) {
					let _filterString = that._buildFilterValues("Level_code4", level4Codes, null);
					if (_filterCount > 0) {
						url += " and " + _filterString;
					} else {
						url += _filterString;
					}
					_filterCount++;
				}

			}

			if (_filterModel.getProperty("/approverLevelCode") !== "") {
				let _approvalLevelCodes = _filterModel.getProperty("/approverLevelCode");
				let _finalStatusCode = [];
				if (_approvalLevelCodes[0] === "") {
					_approvalLevelCodes = _approvalLevelCodes.shift();
				}
				if (_approvalLevelCodes.length > 0) {
					if (_.isArray(_filterModel.getProperty("/approvalStatusCodes")) && !_.isEmpty(_filterModel.getProperty("/approvalStatusCodes"))) {

						let _catalogStatus = _filterModel.getProperty("/approvalStatusCodes");
						if (_catalogStatus[0] === "") {
							_catalogStatus = _catalogStatus.shift();
						}
						// BOC by Shivam for CR 143395 to add new status
						_.forEach(_catalogStatus, function (status) {
							if (status === "P") {
								_finalStatusCode.push("A");
							} else if (status === "S") {
								_finalStatusCode.push("I");
							} else {
								_finalStatusCode.push(status);
							}
						});
						_finalStatusCode = _.uniq(_finalStatusCode);
						// EOC by Shivam for CR 143395 to add new status
						if (_finalStatusCode.length > 0) {
							let _filterString = that._buildFilterValues("Catalogue_Status_", _finalStatusCode, _approvalLevelCodes);
							if (_filterCount > 0) {
								url += " and " + _filterString;
							} else {
								url += _filterString;
							}
							_filterCount++;
						}

					}
				}

				if (_filterModel.getProperty("/possibleApproverCodes") !== "") {
					let _approvercodes = _filterModel.getProperty("/possibleApproverCodes");
					let _approvers = [];
					_approvers.push(_filterModel.getProperty("/possibleApproverCodes"));
					let _filterString = that._buildFilterValues("Possible_agents_", _approvers, _approvalLevelCodes);
					if (_filterCount > 0) {
						url += " and " + _filterString;
					} else {
						url += _filterString;
					}
					_filterCount++;
				}
			}
			return new Promise(function (fnResolve, fnReject) {
				let expandEntities = [];
				let _expandEntities = expandEntities;
				let _sPath = '';
				url = "/ZI_MM_A_VDM_LOG_MERGE_IN";
				let _isRemoveDateEntries = false;
				if (_.isDate(that.getView().getModel("filterViewModel").getProperty("/creationFromDate")) &&
					_.isDate(that.getView().getModel("filterViewModel").getProperty("/creationToDate"))) {
					_isRemoveDateEntries = true;
				}

				_sPath = url;

				var oModel = new sap.ui.model.odata.ODataModel(that.vendorPortalUrl, true);
				oModel.read(_sPath, null, null, null, function (oData, oResponse) {
					that.hideBusyIndicator();
					if (_isRemoveDateEntries) {
						let _fromDate = that.getView().getModel("filterViewModel").getProperty("/creationFromDate");
						let _toDate = that.getView().getModel("filterViewModel").getProperty("/creationToDate");
						_.forEach(oData.results, function (obj) {
							if ((obj.Catalogue_Status_05 === "I" || obj.Catalogue_Status_05 === "A") && (obj.Catalogue_Status_01 === "" && obj.Catalogue_Status_02 ===
									"" && obj.Catalogue_Status_03 === "" && obj.Catalogue_Status_04 === "")) {
								obj.isValidDate = moment(obj.Created_Date_05).isBetween(moment(_fromDate), moment(_toDate), 'days', '[]');
							} else {
								obj.isValidDate = moment(obj.Created_Date_01).isBetween(moment(_fromDate), moment(_toDate), 'days', '[]');
							}

						});
						oData.results = _.orderBy(_.filter(oData.results, {
							"isValidDate": true
						}), 'Catalogue_Number', 'asc');
					}
					fnResolve(oData);
				}, function (oError) {
					that.hideBusyIndicator();
					fnReject(oError);
				});

			});
		},
		_fetchLog: function (_catalogArrayFinal) {
			let that = this;
			that.showBusyIndicator();

			return new Promise(function (fnResolve, fnReject) {

				var oModel = new sap.ui.model.odata.ODataModel(that.vendorPortalUrl, true);
				oModel.setUseBatch(true);
				let _sGroup = jQuery.sap.uid();
				let _batchChangeOperations = [];
				let _chunks = _.chunk(_catalogArrayFinal, '25');

				_.forEach(_chunks, function (_catalogArray) {
					let url = "/ZI_MM_A_VDM_LOG_IN";
					if (_catalogArray.length > 0) {
						url += '?$filter=';
					}
					url += "(";
					_.forEach(_catalogArray, function (catalogId, idx) {
						if (idx > 0) {
							url += encodeURIComponent(' or ');
						}
						url += "Catalogue_Number" + encodeURIComponent(" eq '" + catalogId) + "'";
					});
					url += ")";
					let _sPath = '';
					_sPath = url;
					let _operation = oModel.createBatchOperation(_sPath, "GET");
					_batchChangeOperations.push(_operation);
				});
				oModel.addBatchReadOperations(_batchChangeOperations);
				oModel.submitBatch(function (oData, oResponse) {
					that.hideBusyIndicator();
					fnResolve(oData);
				}, function (oError) {
					that.hideBusyIndicator();
					fnReject(oError);
				});
			});
		},
		_fetchCatalogDetails: function (_catalogArrayFinal) {
			let that = this;
			that.showBusyIndicator();

			return new Promise(function (fnResolve, fnReject) {

				var oModel = new sap.ui.model.odata.ODataModel(that.vendorPortalUrl, true);
				oModel.setUseBatch(true);
				let _sGroup = jQuery.sap.uid();
				let _batchChangeOperations = [];
				let _chunks = _.chunk(_catalogArrayFinal, '25');

				_.forEach(_chunks, function (_catalogArray) {
					let url = "/ZMM_VDM_CDS_REPORT_IN";
					if (_catalogArray.length > 0) {
						url += '?$filter=';
					}
					url += "(";
					_.forEach(_catalogArray, function (catalog, idx) {
						if (idx > 0) {
							url += encodeURIComponent(' or ');
						}
						url += "Catalogue_Number" + encodeURIComponent(" eq '" + catalog.catalogId) + "'";
					});
					url += ")";
					let _sPath = '';
					_sPath = url;

					let _operation = oModel.createBatchOperation(_sPath, "GET");
					_batchChangeOperations.push(_operation);
				});
				oModel.addBatchReadOperations(_batchChangeOperations);
				oModel.submitBatch(function (oData, oResponse) {
					that.hideBusyIndicator();
					fnResolve(oData);
				}, function (oError) {
					that.hideBusyIndicator();
					fnReject(oError);
				});
			});
		},
		_fetchApprovalLog: function () {
			let that = this;
			that.showBusyIndicator();
			return new Promise(function (fnResolve, fnReject) {
				let _filterModel = that.getView().getModel("filterViewModel");
				let _urlParams = {};

				let url = "/ZI_MM_A_VDM_LOG_IN";
				let _isFilter = true;
				let _filterCount = 0;

				if (_filterModel.getProperty("/catalogNumber") === "" &&
					_filterModel.getProperty("/level4Code") === "" &&
					_filterModel.getProperty("/approvalStatusCodes") === "" &&
					_filterModel.getProperty("/approverLevelCode") === "" &&
					_filterModel.getProperty("/possibleApproverCodes") === "") {
					_isFilter = false;
				}
				if (_isFilter) {
					url += '?$filter=';
				}

				if (_filterModel.getProperty("/catalogNumber") !== "") {
					_filterCount++;
					url += "(";
					url += 'Catalogue_Number' + encodeURIComponent(" eq '" + _filterModel.getProperty("/catalogNumber")) + "'";
					url += ")";
				}

				if (_.isArray(_filterModel.getProperty("/approvalStatusCodes")) && !_.isEmpty(_filterModel.getProperty("/approvalStatusCodes"))) {
					if (_filterCount > 0) {
						url += " and ";
					}

					_filterCount++;
					let _arr = _filterModel.getProperty("/approvalStatusCodes");
					let _property = "Catalogue_Status";
					url += "(";

					_.forEach(_arr, function (arrayItem, idx) {
						if (idx > 0) {
							url += encodeURIComponent(' or ');
						}
						url += _property + encodeURIComponent(" eq '" + arrayItem) + "'";
					});
					url += ")";
				}

				if (_.isArray(_filterModel.getProperty("/approverLevelCode")) && !_.isEmpty(_filterModel.getProperty("/approverLevelCode"))) {
					if (_filterCount > 0) {
						url += " and ";
					}
					_filterCount++;
					let _arr = _filterModel.getProperty("/approverLevelCode");
					let _property = "Approval_Level";
					url += "(";

					_.forEach(_arr, function (arrayItem, idx) {
						if (idx > 0) {
							url += encodeURIComponent(' or ');
						}
						url += _property + encodeURIComponent(" eq '" + arrayItem) + "'";
					});
					url += ")";
				}

				if (_.isArray(_filterModel.getProperty("/level4Code")) && !_.isEmpty(_filterModel.getProperty("/level4Code"))) {
					if (_filterCount > 0) {
						url += " and ";
					}
					_filterCount++;

					let _arr = _filterModel.getProperty("/level4Code");
					let _property = "Level_code4";
					url += "(";

					_.forEach(_arr, function (arrayItem, idx) {
						if (idx > 0) {
							url += encodeURIComponent(' or ');
						}
						url += _property + encodeURIComponent(" eq '" + arrayItem) + "'";
					});
					url += ")";
				}

				// if (_.isArray(_filterModel.getProperty("/possibleApproverCodes")) && !_.isEmpty(_filterModel.getProperty(
				// 		"/possibleApproverCodes"))) {
				// 	if (_filterCount > 0) {
				// 		url += " and ";
				// 	}
				// 	_filterCount++;

				// 	let _arr = _filterModel.getProperty("/possibleApproverCodes");
				// 	let _property = "Possible_agents";
				// 	url += "(";

				// 	_.forEach(_arr, function(arrayItem, idx) {
				// 		if (idx > 0) {
				// 			url += encodeURIComponent(' or ');
				// 		}
				// 		url += _property + encodeURIComponent(" eq '" + arrayItem) + "'";
				// 	});
				// 	url += ")";
				// }

				//_urlParams["Catalogue_Number"] = "1000000053";
				let expandEntities = [];
				let _expandEntities = expandEntities;
				let _sPath = UIHelper.generateURL("/ZI_MM_A_VDM_LOG_IN", null, _urlParams, false, false, _expandEntities, _expandEntities.length >
					0, false);

				if (_filterModel.getProperty("/approvalStatusCodes").toString() !== "") {
					_sPath += UIHelper._getSearchFilterTag('Catalogue_Status', _filterModel.getProperty("/approvalStatusCodes").toString(), true);
				}
				if (_filterModel.getProperty("/level4Code").toString() !== "") {
					_sPath += UIHelper._getSearchFilterTag('Level_code4', _filterModel.getProperty("/level4Code").toString(), true);
				}
				if (_filterModel.getProperty("/approverLevelCode").toString() !== "") {
					_sPath += UIHelper._getSearchFilterTag('Approval_Level', _filterModel.getProperty("/approverLevelCode").toString(), true);
				}
				_sPath = url;

				var oModel = new sap.ui.model.odata.ODataModel(that.vendorPortalUrl, true);
				oModel.read(_sPath, null, null, null, function (oData, oResponse) {
					that.hideBusyIndicator();
					fnResolve(oData);
				}, function (oError) {
					that.hideBusyIndicator();
					fnReject(oError);
				});
			});
		}
	});
});