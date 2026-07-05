<?php

require_once( dirname(__FILE__).'/../../php/utility/json.php' );
require_once( dirname(__FILE__).'/../../php/cache.php' );

class rSeedTimeRule
{
	public $pattern;
	public $minHours;
	public $hoursPerGB;
	public $minSizeGB;
	public $maxHours;
	public $ratioMin;
	public $ratioMax;

	public function __construct( $pattern, $minHours, $hoursPerGB, $minSizeGB, $maxHours, $ratioMin, $ratioMax )
	{
		$this->pattern = $pattern;
		$this->minHours = $minHours;
		$this->hoursPerGB = $hoursPerGB;
		$this->minSizeGB = $minSizeGB;
		$this->maxHours = $maxHours;
		$this->ratioMin = $ratioMin;
		$this->ratioMax = $ratioMax;
	}
}

class rSeedTimeRulesList
{
	public $hash = "hitandrun_rules.dat";
	public $lst = array();

	static public function load()
	{
		$cache = new rCache();
		$ar = new rSeedTimeRulesList();
		$cache->get($ar);
		return($ar);
	}

	public function store()
	{
		$cache = new rCache();
		return($cache->set($this));
	}

	public function getContents()
	{
		return($this->lst);
	}

	static public function getDefaults()
	{
		eval( FileUtil::getPluginConf( 'hitandrun' ) );
		return( array(
			'minHours'   => $defaultMinSeedHours,
			'hoursPerGB' => $defaultHoursPerGB,
			'minSizeGB'  => $defaultMinSizeGB,
			'maxHours'   => $defaultMaxSeedHours,
			'ratioMin'   => $defaultRatioMin,
			'ratioMax'   => $defaultRatioMax
		) );
	}

	public function set( $rawBody )
	{
		$data = json_decode($rawBody);
		$d = self::getDefaults();
		$this->lst = array();
		if(is_array($data))
		{
			foreach($data as $item)
			{
				$pattern = isset($item->pattern) ? trim($item->pattern) : '';
				if($pattern==='')
					continue;
				$this->lst[] = new rSeedTimeRule(
					$pattern,
					isset($item->minHours) && is_numeric($item->minHours) ? floatval($item->minHours) : $d['minHours'],
					isset($item->hoursPerGB) && is_numeric($item->hoursPerGB) ? floatval($item->hoursPerGB) : $d['hoursPerGB'],
					isset($item->minSizeGB) && is_numeric($item->minSizeGB) ? floatval($item->minSizeGB) : $d['minSizeGB'],
					isset($item->maxHours) && is_numeric($item->maxHours) ? floatval($item->maxHours) : $d['maxHours'],
					isset($item->ratioMin) && is_numeric($item->ratioMin) ? floatval($item->ratioMin) : $d['ratioMin'],
					isset($item->ratioMax) && is_numeric($item->ratioMax) ? floatval($item->ratioMax) : $d['ratioMax']
				);
			}
		}
		$this->store();
	}
}
