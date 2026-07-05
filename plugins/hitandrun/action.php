<?php

require_once( 'rules.php' );

$mngr = rSeedTimeRulesList::load();

$body = file_get_contents("php://input");
if(!empty($body))
	$mngr->set($body);

CachedEcho::send(JSON::safeEncode($mngr->getContents()),"application/json",true);
