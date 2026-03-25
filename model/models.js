sap.ui.define([
	"sap/ui/model/resource/ResourceModel",
	"sap/ui/model/json/JSONModel",
	"sap/ui/Device",
	"sap/ui/model/odata/v2/ODataModel",
	"sap/ui/model/odata/ODataModel"
], function(ResourceModel,JSONModel,Device,ODataModel,ODataModelBatch) {
	"use strict";

	return {

		createDeviceModel: function() {
			var oModel = new JSONModel(Device);
			oModel.setDefaultBindingMode("OneWay");
			return oModel;
		},
		createODataModel: function() {
			var sUrl = "/sap/opu/odata/sap/ZMMGW_RATE_CARD_APP_REPORT_SRV/";
			return new ODataModel(sUrl,{
				json: true
			});
		},
		createVDMModel:function(){
			var sUrl = "/sap/opu/odata/sap/ZPTP_VENDOR_PORTAL_JP_SRV/";
			return new ODataModel(sUrl,{
				json:true
			});
		},
		createMaterialSearchModel:function(){
			var sUrl = "/sap/opu/odata/sap/ZPTPARTSUB_SRV/";
			return new ODataModel(sUrl,{
				json:true
			});
		}

	};
});