<?php

require_once( 'rules.php' );

eval( FileUtil::getPluginConf( $plugin["name"] ) );

$theSettings->registerPlugin($plugin["name"],$pInfo["perms"]);
$rules = rSeedTimeRulesList::load();
$jResult.="theWebUI.srtRules = ".JSON::safeEncode($rules->getContents()).";";
$jResult.="theWebUI.srtDefaults = ".JSON::safeEncode(array(
	"minHours" => $defaultMinSeedHours,
	"hoursPerGB" => $defaultHoursPerGB,
	"minSizeGB" => $defaultMinSizeGB,
	"maxHours" => $defaultMaxSeedHours,
	"ratioMin" => $defaultRatioMin,
	"ratioMax" => $defaultRatioMax
)).";";
