plugin.loadLang();

if(!$type(theWebUI.getTrackerName))
{
	theWebUI.getTrackerName = function(announce)
	{
		var domain = '';
		if(announce)
		{
			var parts = announce.match(/^(?:([^:\/?#]+):)?(?:\/\/((?:(([^:@]*):?([^:@]*))?@)?([^:\/?#]*)(?::(\d*))?))((((?:[^?#\/]*\/)*)([^?#]*))(?:\?([^#]*))?(?:#(.*))?)/);
			if(parts && (parts.length>6))
			{
				domain = parts[6];
				if(!domain.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/))
				{
					parts = domain.split(".");
					if(parts.length>2)
					{
						if($.inArray(parts[parts.length-2]+"", ["co", "com", "net", "org"])>=0 ||
							$.inArray(parts[parts.length-1]+"", ["uk"])>=0)
							parts = parts.slice(parts.length-3);
						else
							parts = parts.slice(parts.length-2);
						domain = parts.join(".");
					}
				}
			}
		}
		return(domain);
	}
}

plugin.matchRule = function(domains)
{
	var rules = theWebUI.srtRules || [];
	for(var i=0; i<rules.length; i++)
	{
		var pat = (rules[i].pattern || '').toLowerCase();
		if(!pat)
			continue;
		for(var j=0; j<domains.length; j++)
			if(domains[j].toLowerCase().indexOf(pat) >= 0)
				return(rules[i]);
	}
	return(null);
}

plugin.torrentDomains = function(hash)
{
	var trks = theWebUI.trackers[hash] || [];
	var domains = [];
	for(var i=0; i<trks.length; i++)
	{
		if(Number(trks[i].group)!==0)
			continue;
		var d = theWebUI.getTrackerName(trks[i].name);
		if(d)
			domains.push(d);
	}
	return(domains);
}

plugin.computeRemaining = function(hash, torrent)
{
	var domains = plugin.torrentDomains(hash);
	if(!domains.length)
		return(null);
	var rule = plugin.matchRule(domains);
	if(!rule)
		return(null);

	var d = theWebUI.srtDefaults;
	var minHours = parseFloat(rule.minHours);
	var perGB = parseFloat(rule.hoursPerGB);
	var minSizeGB = parseFloat(rule.minSizeGB);
	var maxHours = parseFloat(rule.maxHours);
	var ratioMin = parseFloat(rule.ratioMin);
	var ratioMax = parseFloat(rule.ratioMax);
	if(isNaN(minHours)) minHours = d.minHours;
	if(isNaN(perGB)) perGB = d.hoursPerGB;
	if(isNaN(minSizeGB)) minSizeGB = d.minSizeGB;
	if(isNaN(maxHours)) maxHours = d.maxHours;
	if(isNaN(ratioMin)) ratioMin = d.ratioMin;
	if(isNaN(ratioMax)) ratioMax = d.ratioMax;

	var size = parseFloat(torrent.size) || 0;
	var downloaded = parseFloat(torrent.downloaded) || 0;
	var ratio = (parseFloat(torrent.ratio) || 0) / 1000;

	var required;
	if((ratio >= ratioMax) || ((size > 0) && ((downloaded / size) < ratioMin)))
		required = 0;
	else
	{
		var sizeGB = size / (1024*1024*1024);
		var bonus = Math.max(0, sizeGB - minSizeGB) * perGB;
		required = Math.min(minHours + bonus, maxHours);
	}

	var finishedAt = parseFloat(torrent.srt_finished) || 0;
	var elapsedHours = finishedAt > 0 ? Math.max(0, (new Date().getTime()/1000 - finishedAt) / 3600) : 0;

	return(Math.max(0, required - elapsedHours) * 3600);
}

plugin.recalcAll = function()
{
	if(!plugin.allStuffLoaded)
	{
		setTimeout(plugin.recalcAll,1000);
		return;
	}
	var table = theWebUI.getTable("trt");
	var colId = plugin.canChangeColumns() ? table.getColById("srt_remaining") : -1;
	for(var hash in theWebUI.torrents)
	{
		var torrent = theWebUI.torrents[hash];
		torrent.srt_remaining = plugin.computeRemaining(hash, torrent);
		if(colId>=0)
			table.setValue(hash, colId, torrent.srt_remaining);
	}
}

plugin.hnrPanelId = "phitrun";

// Same "actively downloading or seeding" test theWebUI.getStatusIcon uses to choose
// between the Downloading/Seeding vs Paused/Checking/Queued status icon.
plugin.isTransferring = function(torrent)
{
	return(!!(torrent.state & dStatus.started) &&
		!(torrent.state & dStatus.paused) &&
		!(torrent.state & dStatus.checking) &&
		!(torrent.state & dStatus.hashing));
}

plugin.hnrLabelIds = function(hash, torrent)
{
	if(!(torrent && torrent.srt_remaining > 0))
		return([ "phitrun_no" ]);
	return([ plugin.isTransferring(torrent) ? "phitrun_possible" : "phitrun_warning" ]);
}

plugin.refreshHNRPanel = function()
{
	var catlist = theWebUI.categoryList;
	if(plugin.canChangeCategory() && catlist.statistic.hasPanel(plugin.hnrPanelId))
	{
		catlist.rescan(plugin.hnrPanelId);
		catlist.refreshAndSyncPanel(plugin.hnrPanelId, true);
	}
}

plugin.config = theWebUI.config;
theWebUI.config = function()
{
	if(plugin.canChangeColumns())
	{
		this.tables.trt.columns.push({text: 'Seed Time Remaining', width: '110px', id: 'srt_remaining', type: TYPE_NUMBER});
		plugin.trtFormat = this.tables.trt.format;
		this.tables.trt.format = function(table,arr)
		{
			for(var i in arr)
				if(table.getIdByCol(i)=="srt_remaining")
					arr[i] = (arr[i]===null || arr[i]===undefined || arr[i]==="" || arr[i]<=0) ? "" : theConverter.time(arr[i],true);
			return(plugin.trtFormat(table,arr));
		}
	}
	plugin.config.call(this);

	// Pull rTorrent's own "finished downloading" timestamp into each torrent row.
	plugin.reqId = theRequestManager.addRequest("trt", "d.timestamp.finished=",function(hash,torrent,value)
	{
		const epochSeconds = iv(value);
		torrent.srt_finished = (epochSeconds > 0) ? epochSeconds+theWebUI.deltaTime/1000 : 0;
	});

	if(plugin.canChangeColumns())
		plugin.trtRenameColumn();
}

plugin.webuiAddTorrents = theWebUI.addTorrents;
theWebUI.addTorrents = function(data)
{
	$.each(data.torrents, function(hash, torrent)
	{
		torrent.srt_remaining = plugin.computeRemaining(hash, torrent);
	});
	plugin.webuiAddTorrents.call(theWebUI,data);
}

plugin.webuiAddTrackers = theWebUI.addTrackers;
theWebUI.addTrackers = function(data)
{
	plugin.webuiAddTrackers.call(theWebUI,data);
	plugin.recalcAll();
	plugin.refreshHNRPanel();
}

plugin.trtRenameColumn = function()
{
	if(plugin.allStuffLoaded)
	{
		theWebUI.getTable("trt").renameColumnById("srt_remaining",theUILang.srtColumn);
		if(thePlugins.isInstalled("rss"))
			plugin.rssRenameColumn();
		if(thePlugins.isInstalled("extsearch"))
			plugin.tegRenameColumn();
	}
	else
		setTimeout(arguments.callee,1000);
}

plugin.rssRenameColumn = function()
{
	if(theWebUI.getTable("rss").created)
		theWebUI.getTable("rss").renameColumnById("srt_remaining",theUILang.srtColumn);
	else
		setTimeout(arguments.callee,1000);
}

plugin.tegRenameColumn = function()
{
	if(theWebUI.getTable("teg").created)
		theWebUI.getTable("teg").renameColumnById("srt_remaining",theUILang.srtColumn);
	else
		setTimeout(arguments.callee,1000);
}

// Settings page: one rule per line, "(tracker) pattern | minHours | hoursPerGB | minSizeGB | maxHours | ratioMin | ratioMax".
plugin.rulesToText = function(rules)
{
	var lines = [];
	(rules || []).forEach(function(r)
	{
		lines.push([r.pattern, r.minHours, r.hoursPerGB, r.minSizeGB, r.maxHours, r.ratioMin, r.ratioMax].join(' | '));
	});
	return(lines.join('\n'));
}

plugin.textToRules = function(text)
{
	var d = theWebUI.srtDefaults;
	var rules = [];
	(text || '').split('\n').forEach(function(line)
	{
		line = line.trim();
		if(!line)
			return;
		var parts = line.split('|').map(function(s){ return(s.trim()); });
		var pattern = parts[0];
		if(!pattern)
			return;
		rules.push({
			pattern: pattern,
			minHours: (parts[1] !== undefined && parts[1] !== '') ? parseFloat(parts[1]) : d.minHours,
			hoursPerGB: (parts[2] !== undefined && parts[2] !== '') ? parseFloat(parts[2]) : d.hoursPerGB,
			minSizeGB: (parts[3] !== undefined && parts[3] !== '') ? parseFloat(parts[3]) : d.minSizeGB,
			maxHours: (parts[4] !== undefined && parts[4] !== '') ? parseFloat(parts[4]) : d.maxHours,
			ratioMin: (parts[5] !== undefined && parts[5] !== '') ? parseFloat(parts[5]) : d.ratioMin,
			ratioMax: (parts[6] !== undefined && parts[6] !== '') ? parseFloat(parts[6]) : d.ratioMax
		});
	});
	return(rules);
}

plugin.addAndShowSettings = theWebUI.addAndShowSettings;
theWebUI.addAndShowSettings = function(arg)
{
	if(plugin.enabled)
		$('#srt_rules_ta').val(plugin.rulesToText(theWebUI.srtRules));
	plugin.addAndShowSettings.call(theWebUI,arg);
}

theWebUI.srtWasChanged = function()
{
	return($('#srt_rules_ta').val() !== plugin.rulesToText(theWebUI.srtRules));
}

plugin.setSettings = theWebUI.setSettings;
theWebUI.setSettings = function()
{
	plugin.setSettings.call(this);
	if(plugin.enabled && this.srtWasChanged())
		this.request("?action=setsrtrules");
}

rTorrentStub.prototype.setsrtrules = function()
{
	theWebUI.srtRules = plugin.textToRules($('#srt_rules_ta').val());
	this.content = JSON.stringify(theWebUI.srtRules);
	this.contentType = "application/json";
	this.mountPoint = "plugins/hitandrun/action.php";
	this.dataType = "json";
}

plugin.onLangLoaded = function()
{
	var d = theWebUI.srtDefaults;
	var help = theUILang.srtRulesHelp.replace("%s",
		[d.minHours, d.hoursPerGB, d.minSizeGB, d.maxHours, d.ratioMin, d.ratioMax].join(" | "));
	this.attachPageToOptions(
		$("<div>").attr("id","st_seedtimeremaining").append(
			$("<fieldset>").append(
				$("<legend>").text(theUILang.srtRulesLegend),
				$("<div>").addClass("row").append(
					$("<div>").addClass("col-12").append(
						$("<div>").text(help),
					),
					$("<div>").addClass("col-12").append(
						$("<textarea>").attr({id:"srt_rules_ta", rows: 10}).css({width:"100%"}),
					),
				),
			),
		)[0],
		theUILang.srtRulesTitle,
	);

	if(this.canChangeCategory())
	{
		var catlist = theWebUI.categoryList;
		catlist.refreshPanel[plugin.hnrPanelId] = function(attribs)
		{
			return([...attribs.keys()].map(function(labelId)
			{
				return(catlist.updatedStatisticEntry(plugin.hnrPanelId, labelId));
			}));
		};
		this.addPaneToCategory(plugin.hnrPanelId, theUILang.srtHNRTitle,
			[
				[plugin.hnrPanelId+"_all", {text: theUILang.All, icon: "all"}],
				[plugin.hnrPanelId+"_possible", {text: theUILang.srtHNRPossible, icon: "up-down"}],
				[plugin.hnrPanelId+"_warning", {text: theUILang.srtHNRWarning, icon: "error"}],
				[plugin.hnrPanelId+"_no", {text: theUILang.srtHNRNo, icon: "completed"}],
			],
			[ plugin.hnrLabelIds ]
		);
		plugin.refreshHNRPanel();
	}
}

plugin.onRemove = function()
{
	this.removePageFromOptions("st_seedtimeremaining");
	if(this.canChangeCategory())
	{
		this.removePaneFromCategory(plugin.hnrPanelId);
		delete theWebUI.categoryList.refreshPanel[plugin.hnrPanelId];
		theWebUI.categoryList.resetSelection();
	}
	if(plugin.canChangeColumns())
	{
		theWebUI.getTable("trt").removeColumnById("srt_remaining");
		if(thePlugins.isInstalled("rss"))
			theWebUI.getTable("rss").removeColumnById("srt_remaining");
	}
	theRequestManager.removeRequest("trt", plugin.reqId);
}
