plugin.loadLang();
plugin.loadMainCSS();

// Bytes per unit, depending on the binary/decimal setting.
plugin.sizeFactor = function() { return plugin.useGiB ? 1073741824 : 1000000000; }		// GiB / GB
plugin.notifyFactor = function() { return plugin.useGiB ? 1048576 : 1000000; }			// MiB / MB

plugin.formatSize = function( bytes )
{
	if(!(bytes > 0))
		bytes = 0;
	var base = plugin.useGiB ? 1024 : 1000;
	var units = plugin.useGiB ? ['B','KiB','MiB','GiB','TiB','PiB'] : ['B','KB','MB','GB','TB','PB'];
	var i = 0;
	while((bytes >= base) && (i < units.length-1))
	{
		bytes /= base;
		i++;
	}
	return( (Math.round(bytes*100)/100) + ' ' + units[i] );
}

plugin.setValue = function( full, free, used )
{
	if(free < 0)	
		free = 0;
	if(used < 0)
		used = 0;
	var percent = iv(full ? used/full*100 : 0);
	if(percent>100)
		percent = 100;
	$("#meter-disk-value").width( percent+"%" ).css( { "background-color": (new RGBackground()).setGradient(this.prgStartColor,this.prgEndColor,percent).getColor(),
		visibility: !percent ? "hidden" : "visible" } );
	if(plugin.freeBytesInMeter)
		$("#meter-disk-text").text(plugin.formatSize(free));
	else
		$("#meter-disk-text").text(percent+'%');
	if(theUILang.diskFree)
		$("#meter-disk-pane").prop("title", plugin.formatSize(used)+" / "+plugin.formatSize(full)+" ("+plugin.formatSize(free)+" "+theUILang.diskFree+")");

	if($.noty && plugin.allStuffLoaded)
	{
		var limit = (plugin.notify || 0) * plugin.notifyFactor();
		if((free<limit) && !plugin.noty)
			plugin.noty = $.noty(
			{
				text: theUILang.diskNotification,
				layout : 'bottomLeft',
				type: 'error',
				timeout : false,
				closeOnSelfClick: false
			});
		if((free>limit) && plugin.noty)
		{
			$.noty.close(plugin.noty);
			plugin.noty = null;
		}
	}
}

plugin.init = function()
{
	if(getCSSRule("#meter-disk-holder"))
	{
		plugin.prgStartColor = new RGBackground("#99D699");
		plugin.prgEndColor = new RGBackground("#E69999");
		plugin.addPaneToStatusbar(
			"meter-disk-pane",
			$("<div>").append(
				$("<div>").addClass("icon"),
				$("<div>").attr({id: "meter-disk-holder"}).append(
					$("<div>").attr({id: "meter-disk-value"}).width(0),
					$("<div>").attr({id: "meter-disk-text"}),
				),
			),
			1, true,
		);

		plugin.check = function()
		{
			var AjaxReq = jQuery.ajax(
			{
				type: "GET",
				timeout: theWebUI.settings["webui.reqtimeout"],
			        async : true,
				url : "plugins/diskspace/action.php",
				dataType : "json",
				cache: false,
				success : function(data)
				{
					if(typeof data.quota != "undefined")
					{
						plugin.quota = data.quota;
						plugin.useGiB = data.useGiB;
						plugin.notify = data.notify;
						plugin.partition = data.partition;
						plugin.freeBytesInMeter = data.freeBytesInMeter;
					}
					plugin.setValue( data.total, data.free, data.used );
				},
				complete : function(jqXHR, textStatus)
				{
					plugin.diskTimeout = window.setTimeout(plugin.check,plugin.interval*1000);
				}
			});
		};
		plugin.check();
		plugin.markLoaded();
	}
	else
		window.setTimeout(arguments.callee,500);
};

if(plugin.canChangeOptions())
{

	plugin.quotaInputBytes = function()
	{
		var gib = $$('diskspace_usegib').checked;
		return Math.round( parseFloat($('#diskspace_quota').val()) * (gib ? 1073741824 : 1000000000) );
	}

	theWebUI.diskspaceUpdateUnits = function()
	{
		var gib = $$('diskspace_usegib').checked;
		$('#lbl_diskspace_quota').text( theUILang.diskQuota + " (" + (gib ? theUILang.GB : "GB") + "): " );
		$('#lbl_diskspace_notify').text( theUILang.diskNotify + " (" + (gib ? theUILang.MB : "MB") + "): " );
	}

	plugin.addAndShowSettings = theWebUI.addAndShowSettings;
	theWebUI.addAndShowSettings = function( arg )
	{
		if(plugin.enabled && (typeof plugin.quota != "undefined"))
		{
			$$('diskspace_usegib').checked = !!plugin.useGiB;
			$$('diskspace_freeinmeter').checked = !!plugin.freeBytesInMeter;
			$('#diskspace_quota').val( Math.round(plugin.quota / plugin.sizeFactor() * 100) / 100 );
			$('#diskspace_notify').val( plugin.notify );
			$('#diskspace_partition').val( plugin.partition || '' );
			theWebUI.diskspaceUpdateUnits();
		}
		plugin.addAndShowSettings.call(theWebUI,arg);
	}

	theWebUI.diskspaceWasChanged = function()
	{
		var bytes = plugin.quotaInputBytes();
		return(
			(!isNaN(bytes) && (bytes >= 0) && (bytes != Math.round(plugin.quota))) ||
			($$('diskspace_usegib').checked != !!plugin.useGiB) ||
			($$('diskspace_freeinmeter').checked != !!plugin.freeBytesInMeter) ||
			(parseFloat($('#diskspace_notify').val()) != plugin.notify) ||
			($('#diskspace_partition').val() != (plugin.partition || ''))
		);
	}

	plugin.setSettings = theWebUI.setSettings;
	theWebUI.setSettings = function()
	{
		plugin.setSettings.call(this);
		if(plugin.enabled && theWebUI.diskspaceWasChanged())
		{
			var bytes = plugin.quotaInputBytes();
			if(isNaN(bytes) || (bytes < 0))
				bytes = Math.round(plugin.quota);
			jQuery.ajax(
			{
				type: "POST",
				url: "plugins/diskspace/action.php?action=setsettings",
				data:
				{
					quota:            bytes,
					useGiB:           $$('diskspace_usegib').checked ? '1' : '0',
					freeBytesInMeter: $$('diskspace_freeinmeter').checked ? '1' : '0',
					notify:           parseFloat($('#diskspace_notify').val()) || 0,
					partition:        $('#diskspace_partition').val()
				},
				dataType: "json",
				success: function()
				{
					if(plugin.diskTimeout)
						window.clearTimeout(plugin.diskTimeout);
					plugin.check();	
				}
			});
		}
	}
}

plugin.onLangLoaded = function()
{
	if(this.canChangeOptions())
	{
		this.attachPageToOptions(
			$("<div>").attr({id:"st_diskspace"}).append(
				$("<fieldset>").append(
					$("<legend>").text(theUILang.diskConfiguration),
					// Binary/decimal units
					$("<div>").addClass("row").append(
						$("<div>").addClass("col-md-6").append(
							$("<input>").attr({type:"checkbox", id:"diskspace_usegib", onchange:"theWebUI.diskspaceUpdateUnits();"}),
							$("<label>").attr({for:"diskspace_usegib"}).text(theUILang.diskUseGiB),
						),
					),
					// Quota
					$("<div>").addClass("row").append(
						$("<div>").addClass("col-md-6").append(
							$("<label>").attr({id:"lbl_diskspace_quota", for:"diskspace_quota"}).text(theUILang.diskQuota + " (GB): "),
						),
						$("<div>").addClass("col-md-6").append(
							$("<input>").attr({type:"text", id:"diskspace_quota", maxlength:12, placeholder:theUILang.diskUnlimited}).addClass("flex-grow-1"),
						),
					),
					// Low free space warning threshold
					$("<div>").addClass("row").append(
						$("<div>").addClass("col-md-6").append(
							$("<label>").attr({id:"lbl_diskspace_notify", for:"diskspace_notify"}).text(theUILang.diskNotify + " (MB): "),
						),
						$("<div>").addClass("col-md-6").append(
							$("<input>").attr({type:"text", id:"diskspace_notify", maxlength:12}).addClass("flex-grow-1"),
						),
					),
					// Directory to monitor
					$("<div>").addClass("row").append(
						$("<div>").addClass("col-md-6").append(
							$("<label>").attr({for:"diskspace_partition"}).text(theUILang.diskPartition + ": "),
						),
						$("<div>").addClass("col-md-6").append(
							$("<input>").attr({type:"text", id:"diskspace_partition"}).addClass("flex-grow-1"),
						),
					),
				),
				$("<fieldset>").append(
					$("<legend>").text(theUILang.diskDisplay),
					// Show free space in the meter instead of the percentage
					$("<div>").addClass("row").append(
						$("<div>").addClass("col-md-6").append(
							$("<input>").attr({type:"checkbox", id:"diskspace_freeinmeter"}),
							$("<label>").attr({for:"diskspace_freeinmeter"}).text(theUILang.diskFreeInMeter),
						),
					),
				),
			)[0],
			theUILang.diskspace,
		);
	}
}

plugin.onRemove = function()
{
	plugin.removePageFromOptions("st_diskspace");
	plugin.removePaneFromStatusbar("meter-disk-pane");
	if(plugin.diskTimeout)
	{
		window.clearTimeout(plugin.diskTimeout);
		plugin.diskTimeout = null;
	}
}

plugin.init();
