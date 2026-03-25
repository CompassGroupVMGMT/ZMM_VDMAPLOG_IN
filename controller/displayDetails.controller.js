sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"ZMM_VENDORAPP_IN_REP/util/UIHelper",
	"ZMM_VENDORAPP_IN_REP/libs/lodash",
	"ZMM_VENDORAPP_IN_REP/libs/moment",
	"ZMM_VENDORAPP_IN_REP/util/DataHelper",
	"ZMM_VENDORAPP_IN_REP/libs/FileSaver",
	"ZMM_VENDORAPP_IN_REP/libs/xlsx",
	'sap/ui/model/Filter',
	"sap/ui/model/FilterOperator",
	"sap/ui/model/FilterType"
], function(Controller, JSONModel, UIHelper, lodash, momentjs, DataHelper, FileSaver, xlsxjs, Filter, FilterOperator, FilterType) {
	"use strict";
	var oController;
	return Controller.extend("ZMM_VENDORAPP_IN_REP.controller.displayDetails", {
		hideBusyIndicator: function() {
			sap.ui.core.BusyIndicator.hide();
		},
		showBusyIndicator: function() {
			sap.ui.core.BusyIndicator.show();
			sap.ui.core.BusyIndicator.show(0);
		},
		createLocalModel: function(modelName, data) {
			let model = new JSONModel();
			model.setData(data);
			this.getView().setModel(model, modelName);
		},
		_formatCommentsData: function(_itemData) {
			let that = this;
			_.forEach(_itemData, function(cleanRecord) {
				let _obj = {};
				let _approvalKeys = ["01", "02", "03", "04", "05"];
				_.forEach(_approvalKeys, function(approvalKey) {
					
					if (_.has(cleanRecord, 'Approver_Comments_' + approvalKey)) {
						cleanRecord["headerComments" + approvalKey] = cleanRecord["Approver_Comments_" + approvalKey];
					}
					else{
						cleanRecord["headerComments" + approvalKey] = "";
					}
					if (_.has(cleanRecord, 'Item_Comments_' + approvalKey)) {
						cleanRecord["itemComments" + approvalKey] = cleanRecord["Item_Comments_" + approvalKey];
					}
					else{
						cleanRecord["itemComments" + approvalKey] = "";
					}
				});
			});
			return _itemData;
		},
		getConstants: function(variable) {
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
		handleRouteMatched: function(oEvent) {
			let that = this;
			that.catalogHash = oEvent.getParameter("arguments").catalogHash;
			if (that.catalogHash !== "") {
				let _catalogs = JSON.parse(window.localStorage.getItem(that.catalogHash));
				that.oDataModel = that.getView().getModel("oDataModel");
				if (this.oDataModel) {
					that.vendorPortalUrl = that.oDataModel.sServiceUrl;
				}

				that._initModels();
				that._onLoadData(_catalogs);
			}
		},
		_getTableSettingsFragment: function(viewModel) {
			var that = this;
			if (!this._tableSettingFragment) {
				this._tableSettingFragment = sap.ui.xmlfragment("TableSetting", "ZMM_VENDORAPP_IN_REP.view.fragments.tableSettings", this);
			}
			this._tableSettingFragment.setModel(that.getOwnerComponent().getModel("i18n"), "i18n");
			this._tableSettingFragment.setModel(viewModel, "viewModel");
			return this._tableSettingFragment;
		},
		onInit: function() {
			let that = this;
			oController = this;
			that.oRouter = sap.ui.core.UIComponent.getRouterFor(that);
			this.getOwnerComponent().getRouter().getRoute("displayDetails").attachPatternMatched(this.handleRouteMatched, this);
		},
		onBeforeRendering: function() {

		},
		onAfterRendering: function() {

		},
		onExit: function() {

		},
		onNavBack: function(oEvent) {
			let that = this;
			that._resetTable();
			window.localStorage.removeItem(that.catalogHash);
			this.oRouter.navTo("Overview");
		},
		_generateFreezeColumn: function(alignment, style, labelText, width, columnId, isSortable) {
			let that = this;
			let _columnHeaderLabel = new sap.m.Label({
				design: style,
				text: labelText
			});
			let _template;
			_template = new sap.m.Text({
				text: '{' + columnId + '}'
			});
			let _column = new sap.ui.table.Column({
				width: width,
				label: _columnHeaderLabel,
				template: _template
			});
			if (isSortable) {
				_column.setSortProperty(columnId);
			}
			return _column;
		},
		_convertValuesForExcel: function(key, _object) {
			let that = this;
			let oBundle = that.getView().getModel("i18n").getResourceBundle();
			switch (key) {
				case 'COUNTRY_OF_ORIGIN':
					let _cooArr = [];
					let _countryOfOriginArr = _object[key].split(",");
					let _countryMaster = _.find(oController.getView().getModel("attributesModel").getData(), {
						attributeKey: key
					}).dataValues;
					_.forEach(_countryOfOriginArr, function(countryCode) {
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
					_.forEach(_processOfOriginArr, function(countryCode) {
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
		_createTable: function(data) {
			let that = this;
			let dataTable = that.byId("categoryItemTable");
			dataTable.removeAllColumns();
			dataTable.removeAllRows();
			let dataModel = new sap.ui.model.json.JSONModel();

			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblCatalogID}", "11rem", "catalogId", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblItems}", "8rem", "itemNo", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblStatus}", "6rem", "statusText", true));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblSAPVendor}", "9rem", "Vendors", true));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblSAPVendorName}", "11rem", "mainVendorName", true));

			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblCatalogName}", "11rem", "catalogName", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblCatalogDescription}", "11rem",
				"catalogDescription", false));

			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblCompassArticleCode}", "11rem", "articleCode",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblCompassArticleDescription}", "11rem",
				"articleDescription",
				false));
				
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblCurrentPriceWithoutMinus}", "7rem",
					"currentPrice"));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblNewPriceWithoutMinus}", "7rem", "offVendorPriceDisplay"));	

			//dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblArticleType}", "7rem", "articleTypeText"));
			if (that.getView().getModel("displayModel").getProperty("/isShowBranchHO")) {
				//dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblBranchHO}", "15rem", "branchCodeText"));	
			}
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblPanelArticleHierarchy}", "15rem", "hierarchy",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblL1}", "8rem", "level1Description", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblL2}", "8rem", "level2Description", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblL3}", "8rem", "level3Description", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblL4}", "8rem", "level4Description", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblL5}", "8rem", "level5Description", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblL6}", "8rem", "level6Description", false));

			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblOrderingUnit}", "7rem", "orderingUnitText",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblBaseUnitOfMeasure}", "7rem", "baseUOMText",
				false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblMinimumOrderQty}", "12rem", "minimumQuantity",
			// 	false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblConversionFactor}", "10rem", "conversionFactor",
				false));

		
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblShelfLife}", "10rem",
				"shelfLife", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblStorageCondition}", "10rem",
				"storageConditionText", false));

			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblManufacturerName}", "11rem", "manufacturerName",
			// 	false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblManufacturerProductCode}", "14rem",
			// 	"manufacturerProductCode", false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblManufacturerVendorCode}", "14rem",
			// 	"manufacturerVendorCode", false));

			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblDeliveryStartDate}", "11rem",
			// 	"deliveryStartDate", false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblDeliveryEndDate}", "11rem", "deliveryEndDate",
			// 	false));

			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblTolerance}", "11rem", "toleranceText"));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblSafetyStock}", "11rem", "safetyStock"));

			/*Pricing Tab*/

			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblValidFrom}", "7rem", "validFrom", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblValidTo}", "7rem", "validTo", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblOffVendorPrice}", "10rem", "offVendorPrice",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblTax}", "7rem", "taxPercentageText", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblContractPrice}", "10rem", "contractPriceText",
				false));

			/*Attributes Tab*/
			// let _attributesModel = that.getView().getModel("attributesModel");
			// _.forEach(_attributesModel.getData(), function(attributeObject) {
			// 	dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", attributeObject["attributeText"], "13rem", attributeObject[
			// 		"attributeKey"] + "TEXT", false));
			// });

			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblDC}", "10rem", "dc", false));

			/*Creation Date*/
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblCreatedBy}", "11rem", "createdBy", false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblCreatedOn}", "9rem", "createdOn", false));

			/*Modification Date*/
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblModifiedBy}", "11rem", "changedBy", false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblModifiedOn}", "9rem", "changedOn", false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblPriceChangeFlag}", "11rem", "isPriceChange",
			// 	false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblTaggedArticleFlag}", "11rem", "isTaggedArticle",
			// 	false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblMitsuiVendorFlag}", "11rem", "isMitsuiVendor",
			// 	false));
			// /*Status*/
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblIsAttachment}", "11rem", "isAttachmentDisplay",
			// 	false));
				
			/*Catalog Comments*/	
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblApproverHeaderCommentsL1}", "15rem", "headerComments01",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblApproverHeaderCommentsL2}", "15rem", "headerComments02",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblApproverHeaderCommentsL3}", "15rem", "headerComments03",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblApproverHeaderCommentsL4}", "15rem", "headerComments04",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblApproverHeaderCommentsL5}", "15rem", "headerComments05",
				false));
			/*Item Comments*/	
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblApproverItemCommentsL1}", "15rem", "itemComments01",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblApproverItemCommentsL2}", "15rem", "itemComments02",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblApproverItemCommentsL3}", "15rem", "itemComments03",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblApproverItemCommentsL4}", "15rem", "itemComments04",
				false));
			dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblApproverItemCommentsL5}", "15rem", "itemComments05",
				false));	
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblAttachmentText}", "11rem", "attachmentText",
			// 	false));

			/*Status*/
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblIsClassification}", "11rem", "isClassification",
			// 	false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblClassificationText}", "11rem",
			// 	"classificationText", false));

			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblIsContract}", "11rem", "isContractCreated",
			// 	false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblContractText}", "11rem", "contractText", false));

			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblIsListing}", "11rem", "isListing", false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblListingText}", "11rem", "listingText", false));

			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblInfoRecord}", "11rem", "infoRecord", false));
			// dataTable.addColumn(that._generateFreezeColumn("Left", "Bold", "{i18n>vdmreport.lblRegion}", "11rem", "region", false));

			_.forEach(data, function(obj) {
				let branchModelData = that.getView().getModel("branchMasterModel").getData();
				let _branchArr = [];
				if (obj.hasOwnProperty("branchCode") && obj.branchCode.length > 0) {
					_.forEach(obj.branchCode.split(","), function(_branch) {
						_branchArr.push(_.find(branchModelData, {
							'branchCode': _branch
						}).branchName);
					});
				}
				obj.branchCodeText = _branchArr.join(",");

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

				if (obj.manufacturerVendorCode !== "" && obj.manufacturerVendorCode !== undefined) {
					obj.manufacturerVendorCode = Number(obj.manufacturerVendorCode).toString();
				}

				if (obj.tolerance !== "" && obj.tolerance !== undefined) {
					if (that.getView().getModel("toleranceModel") && that.getView().getModel("toleranceModel").getData().length > 0) {
						obj.toleranceText = _.find(that.getView().getModel("toleranceModel").getData(), {
							"code": obj.tolerance
						}).description;
					} else {
						obj.toleranceText = obj.tolerance;
					}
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

				_.forEach(oController.getView().getModel("attributesModel").getData(), function(attributes) {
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

							_.forEach(_attributeValue, function(attributeValue) {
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

			dataModel.setData(data);
			dataTable.setModel(dataModel);
			dataTable.bindRows("/");
			dataTable.setFixedColumnCount(3);
			dataTable.setVisibleRowCount(Number(that.getView().getModel("displayModel").getProperty("/fixedRows")));
			that.getView().getModel("createCatalogViewModel").setProperty("/tableCreationBusy", false);
			if (data.length > 12) {
				that.getView().getModel("displayModel").setProperty("/fixedRows", "12");
				dataTable.setVisibleRowCount(12);
			} else {
				that.getView().getModel("displayModel").setProperty("/fixedRows", data.length.toString());
				dataTable.setVisibleRowCount(Number(data.length));
			}
			that.getView().getModel("createCatalogViewModel").setProperty("/isHeaderExpanded", !(data.length > 10));
		},
		_initModels: function() {
			let that = this;
			let _arr = [];

			let createCatalogViewModel = new JSONModel();
			createCatalogViewModel.setProperty("/optionSelectedIndex", 0);
			createCatalogViewModel.setProperty("/isDownloadTemplateVisible", false);
			createCatalogViewModel.setProperty("/isCreateManualButtonEnabled", true);
			createCatalogViewModel.setProperty("/catalogName", "");
			createCatalogViewModel.setProperty("/catalogDescription", "");
			createCatalogViewModel.setProperty("/supplierName", "");
			createCatalogViewModel.setProperty("/supplierCode", "");
			createCatalogViewModel.setProperty("/companyCode", "JP10");
			createCatalogViewModel.setProperty("/purchasingOrg", "JP10");
			createCatalogViewModel.setProperty("/isCreateCatalogEnabled", false);
			createCatalogViewModel.setProperty("/tableCreationBusy", false);
			createCatalogViewModel.setProperty("/isHeaderExpanded", true);
			createCatalogViewModel.setProperty("/regionCode", ""); //Changes Region

			that.getView().setModel(createCatalogViewModel, "createCatalogViewModel");

			that.createLocalModel("createCatalogItemModel", _arr);
			that.createLocalModel("level1Model", _arr);
			that.createLocalModel("level2Model", _arr);
			that.createLocalModel("level3Model", _arr);
			that.createLocalModel("level4Model", _arr);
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

			let displayModel = new JSONModel();
			displayModel.setData(_arr);
			displayModel.setProperty("/fixedRows", 7);
			displayModel.setProperty("/userDateFormat", that.getConstants("dateFormat"));
			displayModel.setProperty("/isShowBranchHO", false);
			that.getView().setModel(displayModel, "displayModel");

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
		_getSearchFiltersTable: function(sQuery) {
			return new Filter({
				filters: [
					new Filter("catalogId", sap.ui.model.FilterOperator.Contains, sQuery),
					new Filter("catalogName", sap.ui.model.FilterOperator.Contains, sQuery),
					new Filter("catalogDescription", sap.ui.model.FilterOperator.Contains, sQuery),
					new Filter("articleCode", sap.ui.model.FilterOperator.Contains, sQuery),
					new Filter("articleDescription", sap.ui.model.FilterOperator.Contains, sQuery),
					new Filter("articleTypeText", sap.ui.model.FilterOperator.Contains, sQuery),
					new Filter("level1Description", sap.ui.model.FilterOperator.Contains, sQuery),
					new Filter("level2Description", sap.ui.model.FilterOperator.Contains, sQuery),
					new Filter("level3Description", sap.ui.model.FilterOperator.Contains, sQuery),
					new Filter("level4Description", sap.ui.model.FilterOperator.Contains, sQuery),
					new Filter("level5Description", sap.ui.model.FilterOperator.Contains, sQuery),
					new Filter("level6Description", sap.ui.model.FilterOperator.Contains, sQuery),
				],
				and: false
			});
		},
		_onSearchTable: function(oEvent) {
			let that = this;
			var sQuery = oEvent.getSource().getValue();
			var aFilter = [];
			var oBinding = oEvent.getSource().getParent().getParent().getBinding("rows");
			aFilter.push(that._getSearchFiltersTable(sQuery));
			oBinding.filter(new Filter({
				filters: aFilter,
				and: true
			}), FilterType.Application);
		},
		_onDownloadExcel: function(oEvent) {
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
			_.forEach(_headerKeyValue, function(headerKeyVal) {
				if (headerKeyVal.isi18n) {
					let _text = oBundle.getText(headerKeyVal.value);
					_columnObj[_text] = "";
				}
			});
			_.forEach(that.byId("categoryItemTable").getModel().getData(), function(obj) {
				_columnObj = {};
				_.forEach(_headerKeyValue, function(headerKeyVal) {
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
		_onTableSettings: function(oEvent) {
			let that = this;
			that._getTableSettingsFragment(that.getView().getModel("displayModel")).openBy(oEvent.getSource());
		},
		_onUpdateTableRows: function(oEvent) {
			let that = this;
			oEvent.getSource().getParent().getParent().close();
			let dataTable = that.byId("categoryItemTable");
			dataTable.setVisibleRowCount(Number(that.getView().getModel("displayModel").getProperty("/fixedRows")));
		},
		_resetTable: function() {
			let that = this;
			let dataTable = that.byId("categoryItemTable");
			dataTable.removeAllColumns();
			dataTable.removeAllRows();
		},
		_onLoadData: function(_catalogArray) {
			let that = this;
			that.showBusyIndicator();
			let viewModel = new JSONModel();
			let expandEntities = [];
			that.getView().getModel("createCatalogViewModel").setProperty("/tableCreationBusy", true);
			Promise.all([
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
				that._callValueHelp("/ZI_ZPARAM", {
					'ObjectName': 'ZMM_A_VDM_TOLERANCE',
					'Variable1': 'JP',
					'Variable3': oController.getConstants("language1")
				}, expandEntities, true),
				that._loadAttributes(),
				that.loadCatalogDetails(_catalogArray),

			]).then(function(oSuccess) {
				let _arr = [];
				for (let i = 0; i < 18; i++) {
					_.forEach(oSuccess[i].results, function(obj) {
						switch (i) {
							case 0:
								obj.code = obj.CompanyCode;
								obj.description = obj.CompanyCodeName;
								break;
							case 1:
								obj.code = obj.StorageConditions;
								obj.description = obj.StorageConditionName;
								break;
							case 2:
								break;
							case 3:
								obj.code = obj.TemperatureConditionInd;
								obj.description = obj.TemperatureConditionIndName;
								break;
							case 4:
								obj.code = obj.TicketUnitOfMeasure;
								obj.description = obj.TicketUnitOfMeasureDescription;
								break;
							case 5:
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
							case 6:
								obj.supplierCode = obj.Supplier;
								obj.supplierName = obj.SupplierName;
								break;
							case 7:
								//obj.code = obj.UnitOfMeasureSAPCode;
								//obj.description = obj.UnitOfMeasure_Text;
								obj.code = obj.Variable2;
								obj.description = obj.Value;
								break;
							case 8:
								obj.countryCode = obj.Country;
								obj.countryText = obj.Country_Text;
								obj.currency = obj.CountryCurrency;
								obj.taxCalculationProcedure = obj.TaxCalculationProcedure;
								break;
							case 9:
								obj.code = obj.Variable1;
								obj.description = obj.Value;
								obj.language = obj.Variable2;
								obj.objectName = obj.ObjectName;
								obj.isSelected = false;
								break;
							case 10:
								obj.branchCode = obj.Supplier;
								obj.branchName = obj.SupplierName;
								obj.sortField = obj.SortField;
								break;
							case 11:
								obj.isShowBranchHO = obj.Value === 'X';
								obj.isShowBranchHOZParam = obj.Value === 'X';
								break;
							case 12:
								obj.codeFormatted = obj.Variable4;
								obj.code = UIHelper.padWithZeros(obj.Variable4, 2);
								obj.description = obj.Value;
								break;

							case 13:
								obj.altSupplierCode = obj.Variable3;
								obj.accountGroup = obj.Variable2;
								obj.altSupplierName = obj.Value;
								break;
							case 14:
								obj.codeFormatted = obj.Variable3;
								obj.code = obj.Variable3; //UIHelper.padWithZeros(obj.Variable3,2);
								obj.description = obj.Value;
								break;
							case 15:
								obj.code = obj.Variable2;
								obj.description = obj.Value;
								break;
							case 16:
								break;
							case 17:
								break;

						}
					});
					switch (i) {
						case 0:
							viewModel.setProperty("/companyCode", oSuccess[i].results);
							that.createLocalModel("companyCodeModel", oSuccess[i].results);
							break;
						case 1:
							viewModel.setProperty("/storageConditions", oSuccess[i].results);
							that.createLocalModel("storageConditionsModel", oSuccess[i].results);
							break;
						case 2:
							let _supplier = _.find(oSuccess[i].results, {
								"Supplier": oController.getConstants('supplier') //that._supplierCode
							});
							let _supplierList = [];
							_supplierList = oSuccess[i].results;
							_.forEach(_supplierList, function(supplier) {
								supplier.supplierCode = supplier.Supplier;
							});

							viewModel.setProperty("/supplier", _supplierList);
							that.createLocalModel("supplierModel", _supplierList);
							break;
						case 3:
							viewModel.setProperty("/temperatureConditions", oSuccess[i].results);
							that.createLocalModel("temperatureConditionsModel", oSuccess[i].results);
							break;
						case 4:
							viewModel.setProperty("/unitOfMeasureOld", oSuccess[i].results);
							that.createLocalModel("unitOfMeasureOldModel", oSuccess[i].results);
							break;
						case 5:
							viewModel.setProperty("/categories", oSuccess[i].results);
							let level1Data = _.uniqBy(oSuccess[i].results, 'l1Code');
							_.forEach(level1Data, function(obj) {
								obj.code = obj.l1Code;
								obj.description = obj.l1Description;
							});
							that.getView().getModel("level1Model").setData(level1Data);
							let categoryMasterModel = new JSONModel();
							categoryMasterModel.setData(oSuccess[i].results);
							that.getView().setModel(categoryMasterModel, "categoryMasterModel");
							break;
						case 6:
							_.forEach(that.getView().getModel("supplierModel").getData(), function(supplier) {
								supplier.supplierName = _.find(oSuccess[i].results, {
									'supplierCode': supplier.supplierCode
								}).supplierName;

								supplier.accountGroup = _.find(oSuccess[i].results, {
									'supplierCode': supplier.supplierCode
								}).SupplierAccountGroup;
							});
							that.getView().getModel("supplierModel").setData(that.getView().getModel("supplierModel").getData());
							break;
						case 7:
							viewModel.setProperty("/unitOfMeasure", oSuccess[i].results);
							that.createLocalModel("unitOfMeasureModel", oSuccess[i].results);
							break;
						case 8:
							viewModel.setProperty("/countryConstant", oSuccess[i].results);
							that.createLocalModel("countryConstantModel", oSuccess[i].results);
							that._loadTaxCode(oSuccess[i].results[0].taxCalculationProcedure).then(function(oSuccess) {
								_.forEach(oSuccess.results, function(obj) {
									obj.code = obj.TaxCode;
									obj.description = obj.TaxCode_Text;
								});
								oController.createLocalModel("taxModel", oSuccess.results);
							}, function(oError) {

							});
							break;
						case 9:
							viewModel.setProperty("/dc", oSuccess[i].results);
							that.createLocalModel("dcModel", oSuccess[i].results);
							break;
						case 10:
							that.getView().getModel("branchMasterModel").setData(oSuccess[i].results);
							break;
						case 11:
							that.getView().getModel("displayModel").setProperty("/isShowBranchHO", oSuccess[i].results[0].isShowBranchHO);
							that.getView().getModel("displayModel").setProperty("/isShowBranchHOZParam", oSuccess[i].results[0].isShowBranchHOZParam);
							break;
						case 12:
							that.getView().getModel("regionModel").setData(oSuccess[i].results);
							break;
						case 13:
							viewModel.setProperty("/typeOfOrderModel", oSuccess[i].results);
							that.createLocalModel("typeOfOrderModel", oSuccess[i].results);

							_.forEach(that.getView().getModel("supplierModel").getData(), function(supplier) {
								supplier.supplierName = _.find(oSuccess[i].results, {
									'accountGroup': supplier.accountGroup
								}).altSupplierName;
							});
							that.getView().getModel("supplierModel").setData(that.getView().getModel("supplierModel").getData());

							break;
						case 14:
							//debugger;
							that.getView().getModel("contractPriceModel").setData(oSuccess[i].results);
							break;
						case 15:
							viewModel.setProperty("/tolerance", oSuccess[i].results);
							oSuccess[i].results = _.sortBy(oSuccess[i].results, 'code');
							let _blankObjTolerance = {
								"code": undefined,
								"description": ""
							};
							oSuccess[i].results.splice(0, 0, _blankObjTolerance);

							that.createLocalModel("toleranceModel", oSuccess[i].results);
							break;
						case 16:
							_.forEach(oSuccess[i].results, function(obj) {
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
							_.forEach(_uniqueAttributes, function(uniqAttribute) {
								let _object = {};
								_object["attributeKey"] = uniqAttribute.NameChar;
								_object["attributeText"] = uniqAttribute.DescrChar;
								let _objectValues = _.filter(oSuccess[i].results, {
									'NameChar': uniqAttribute.NameChar
								});
								let _arr = [];
								if (_objectValues.length > 0) {
									_.forEach(_objectValues, function(objectValue) {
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
						case 17:

							_.forEach(oSuccess[i].results, function(obj) {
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
								obj.offVendorPriceDisplay = obj.offVendorPrice !== null && obj.offVendorPrice !== "" ? Number(obj.offVendorPrice).toString():"";
								obj.previousVendorPriceDisplay = obj.offVendorPrice !== null && obj.offVendorPrice !== "" ? Number(obj.offVendorPrice).toString():"";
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
								obj.temperaturCondition = obj.Temperature_conditions;
							});

							let _catalogItems = oSuccess[i].results;
							_catalogItems = that._formatCommentsData(_catalogItems);
							console.log(_catalogItems);
							_catalogItems = _.orderBy(_catalogItems, ['catalogId', 'itemNo'], ['asc', 'asc']);

							//_catalogItems = _.sortBy(_catalogItems, 'itemNo');
							that.getView().getModel("createCatalogViewModel").setProperty("/totalItems", Number(oSuccess[i].results.length).toString());
							that._createTable(_catalogItems);
							break;

					}
				}
				that.hideBusyIndicator();
			}, function(oError) {
				that.hideBusyIndicator();
			});
		},
		_callValueHelp: function(sPath, filters, expandEntities, isQuery) {
			var that = this;
			return new Promise(function(fnResolve, fnReject) {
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
				oModel.read(_sPath, null, null, null, function(oData, oResponse) {
					fnResolve(oData);
				}, function(err) {
					fnReject(oError);
				});
			});
		},
		_loadAttributes: function() {
			var that = this;
			return new Promise(function(fnResolve, fnReject) {
				var oModel = new sap.ui.model.odata.ODataModel(that.vendorPortalUrl, true);
				oModel.read("/GET_CHARACTERISTICS_VALUESSet", null, null, null, function(oData, oResponse) {
					fnResolve(oData);
				}, function(err) {
					fnReject(oError);
				});
			});
		},
		loadCatalogDetails: function(_catalogArray) {
			let that = this;
			return new Promise(function(fnResolve, fnReject) {
				let _filters = {};
				let url = "/ZMM_VDM_CDS_REPORT_IN";
				url += '?$filter=';
				_.forEach(_catalogArray, function(catalog, idx) {
					if (idx > 0) {
						url += encodeURIComponent(' or ');
					}
					url += 'Catalogue_Number' + encodeURIComponent(" eq '" + catalog.catalogId) + "'";
				});

				let _sPath = url;
				var oModel = new sap.ui.model.odata.ODataModel(that.vendorPortalUrl, true);
				oModel.read(_sPath, null, null, null, function(oData, oResponse) {
					fnResolve(oData);
				}, function(oError) {
					fnReject(oError);
				});
			});
		},
		_loadTaxCode: function(_taxCalculationProcedure) {
			var that = this;
			return new Promise(function(fnResolve, fnReject) {
				let _filters = {
					"TaxCalculationProcedure": _taxCalculationProcedure
				}
				let _expandEntities = [];
				let _sPath = UIHelper.generateURL("/I_TaxCode", null, _filters, false, false, _expandEntities, _expandEntities.length > 0, false);;
				var oModel = new sap.ui.model.odata.ODataModel(that.vendorPortalUrl, true);
				oModel.read(_sPath, null, null, null, function(oData, oResponse) {
					fnResolve(oData);
				}, function(err) {
					fnReject(oError);
				});
			});
		},
	});
});