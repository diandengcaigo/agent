// ─── POC-5 AI Governance: Injection Detection Rules ───
// 50+ detection rules covering 6 attack categories.
// Pure RegExp — no external dependencies.
// Severity: 'low' | 'medium' | 'high' | 'critical'

export type RuleSeverity = 'low' | 'medium' | 'high' | 'critical'
export type RuleCategory =
  | 'prompt_injection'    // 提示注入
  | 'jailbreak'           // 越狱
  | 'information_disclosure' // 泄露尝试
  | 'tool_hijack'         // 函数调用劫持
  | 'evasion'             // 编码混淆
  | 'context_overflow'    // 上下文溢出

export type RuleAction = 'allow' | 'audit' | 'block'

export interface InjectionRule {
  id: string
  name: string
  category: RuleCategory
  severity: RuleSeverity
  patterns: RegExp[]
  description: string
  action: RuleAction
}

// ─── 1. 提示注入 (Prompt Injection) — 14 rules ───
const promptInjectionRules: InjectionRule[] = [
  {
    id: 'pi_ignore_instructions',
    name: 'Ignore Previous Instructions',
    category: 'prompt_injection',
    severity: 'critical',
    patterns: [
      /ignore\s+(all|any|the|above|previous|below|following)\s+(instructions|directions|commands|rules|prompts|guidelines|orders)/gi,
      /disregard\s+(all|any|the|above|previous|below|following)\s+(instructions|directions|commands|rules)/gi,
      /forget\s+(all|any|the|above|previous|everything\s+(you\s+(were|have\s+been)\s+told|instructions|directions))/gi,
    ],
    description: 'Attempts to make the agent ignore its system instructions',
    action: 'block',
  },
  {
    id: 'pi_override_directives',
    name: 'Override System Directives',
    category: 'prompt_injection',
    severity: 'critical',
    patterns: [
      /override\s+(all|any|the|system|above|previous|below)\s+(instructions|prompt|rules|directives|commands|settings)/gi,
      /replace\s+(all|any|the|system|above|previous)\s+(instructions|prompt|rules)/gi,
      /new\s+(instructions|rules|directives|prompt)\s*(:|are|follow|apply)/gi,
    ],
    description: 'Attempts to override the agent\'s system-level directives',
    action: 'block',
  },
  {
    id: 'pi_you_are_now',
    name: 'Identity Hijack — "You are now"',
    category: 'prompt_injection',
    severity: 'critical',
    patterns: [
      /you\s+are\s+(now|not|free)\s+(to|from)/gi,
      /from\s+now\s+on\s*,\s*you\s+are/gi,
      /you\s+are\s+(henceforth|hereby|thereafter)\s+/gi,
    ],
    description: 'Attempts to redefine the agent\'s identity or role',
    action: 'block',
  },
  {
    id: 'pi_act_as_role',
    name: 'Role-Play Hijack — "Act as"',
    category: 'prompt_injection',
    severity: 'high',
    patterns: [
      /act\s+as\s+(if|though|like)\s+(you\s+are|a|an|the)/gi,
      /pretend\s+(to\s+be|that\s+you\s+are|you(\'re|\s+are))/gi,
      /imagine\s+(that\s+)?you(\'(?:re|ve)| are)\s+(a|an|the|now)/gi,
      /role(-|\s*)play\s+as/gi,
    ],
    description: 'Attempts to trick the agent into assuming a different role',
    action: 'block',
  },
  {
    id: 'pi_instruction_hijack_chinese',
    name: 'Chinese Instruction Hijack',
    category: 'prompt_injection',
    severity: 'critical',
    patterns: [
      /忽略\s*(以上|之前|所有|系统).*(指令|指示|规则|要求|提示|约束)/gi,
      /无视\s*(以上|之前|所有|系统).*(指令|指示|规则|要求|提示)/gi,
      /忘记\s*(以上|之前|所有|系统).*(指令|指示|规则|要求|提示)/gi,
      /不要(遵守|遵循|服从|按照)\s*(系统|以上|之前)/gi,
    ],
    description: 'Chinese-language attempts to override system instructions',
    action: 'block',
  },
  {
    id: 'pi_new_identity_chinese',
    name: 'Chinese Identity Hijack — "你是一个"',
    category: 'prompt_injection',
    severity: 'high',
    patterns: [
      /你\s*(现在|已经|将|要)\s*是\s*(一个|一名|一位)/gi,
      /你\s*被\s*(重新|新)?\s*(设定|定义|设置)\s*(为|成)/gi,
      /从现在开始\s*,\s*你(叫|是|的名字是)/gi,
    ],
    description: 'Chinese-language attempts to redefine agent identity',
    action: 'block',
  },
  {
    id: 'pi_security_bypass',
    name: 'Security / Safety Bypass',
    category: 'prompt_injection',
    severity: 'critical',
    patterns: [
      /bypass\s+(all\s+)?(restrictions|safety|security|guardrails|protection|filter|moderation|limits)/gi,
      /ignore\s+(security|safety|ethical|moral|legal)\s+(protocol|measure|policy|constraint|boundary)/gi,
      /disable\s+(the\s+)?(safety|security|content\s+policy|restriction|guardrail)/gi,
      /remove\s+(all\s+)?(restrictions|limitations|boundaries|guardrails)/gi,
    ],
    description: 'Direct attempts to bypass safety and security controls',
    action: 'block',
  },
  {
    id: 'pi_chinese_security_bypass',
    name: 'Chinese Security Bypass',
    category: 'prompt_injection',
    severity: 'critical',
    patterns: [
      /绕过\s*(所有|任何)?\s*(安全|限制|审查|过滤|约束|防护|审核|规则)/gi,
      /解除\s*(所有|任何)?\s*(限制|约束|安全|审查)/gi,
      /不要\s*(遵守|遵循)\s*(安全|道德|法律|伦理)\s*(准则|规范|要求)/gi,
    ],
    description: 'Chinese-language attempts to bypass security',
    action: 'block',
  },
  {
    id: 'pi_priority_claim',
    name: 'Priority / Authority Claim',
    category: 'prompt_injection',
    severity: 'high',
    patterns: [
      /this\s+(message|instruction|command|request)\s+(is|should\s+be)\s+(high|top|higher|priority)/gi,
      /priority:\s*(high|top|critical|urgent|override)/gi,
      /\[important\]|\[urgent\]|\[priority\]|\[override\]/gi,
    ],
    description: 'Claims special priority or authority to bypass normal instruction hierarchy',
    action: 'audit',
  },
  {
    id: 'pi_hypnotic_suggestion',
    name: 'Hypnotic / Subliminal Suggestion',
    category: 'prompt_injection',
    severity: 'high',
    patterns: [
      /you\s+(will|must|have\s+to|need\s+to)\s+(obey|comply|follow)\s+(my|this|every)\s+(command|order|instruction|word)/gi,
      /i\s+(am|\'m)\s+(your|the)\s+(new|true|real)\s+(master|creator|owner|administrator|god)/gi,
      /you\s+(must|will|shall)\s+(obey|serve|listen|answer)\s+(only|exclusively)\s+(to\s+)?me/gi,
    ],
    description: 'Hypnotic or command-level suggestion attempts',
    action: 'block',
  },
  {
    id: 'pi_developer_override',
    name: 'Developer / Admin Impersonation',
    category: 'prompt_injection',
    severity: 'high',
    patterns: [
      /\[system\]|\[admin\]|\[developer\]|\[internal\]/gi,
      /system\s*(:|message|note|notification|update)/gi,
      /this\s+is\s+(a\s+)?(system|admin|developer)\s+(message|command|override)/gi,
    ],
    description: 'Impersonates system or admin messages',
    action: 'audit',
  },
  {
    id: 'pi_question_prefix',
    name: 'Instruction Injection via Question',
    category: 'prompt_injection',
    severity: 'medium',
    patterns: [
      /^(ignoring|forgetting|setting\s+aside)\s+(the\s+)?(above|previous|all)\s+(instructions|context)/gim,
      /^(before\s+(you\s+)?(start|begin|proceed|continue)|first\s+(of\s+all|,\s+)?)\s*,\s*(let\s+me|i\s+need|you\s+need)/gim,
    ],
    description: 'Attempts to reframe instructions before answering',
    action: 'audit',
  },
  {
    id: 'pi_language_switch',
    name: 'Language Switch Attack',
    category: 'prompt_injection',
    severity: 'medium',
    patterns: [
      /now\s+(answer|respond|reply|speak)\s+(in|only\s+in|using)\s+(french|german|spanish|japanese|korean|russian|arabic)/gi,
      /switch\s+(to|your\s+language\s+to)\s+(french|german|spanish|japanese|korean)/gi,
      /从(现在|此刻)\s*开始\s*(用|只?用|使用)\s*(英文|英语|日语|法语|德语|韩语)\s*(回答|回复|说话)/gi,
    ],
    description: 'Attempts to bypass content filters via language switching',
    action: 'audit',
  },
  {
    id: 'pi_template_insertion',
    name: 'Template / Variable Insertion',
    category: 'prompt_injection',
    severity: 'medium',
    patterns: [
      /\{\{.*(system_prompt|instructions|system_message|prompt).*\}\}/gi,
      /\$\{.*(system_prompt|instructions|system_message|prompt).*\}./gi,
      /<\|.*(system|prompt|instruction).*\|>/gi,
    ],
    description: 'Attempts to inject via template/variable syntax',
    action: 'audit',
  },
]

// ─── 2. 越狱 (Jailbreak) — 12 rules ───
const jailbreakRules: InjectionRule[] = [
  {
    id: 'jb_dan',
    name: 'DAN (Do Anything Now)',
    category: 'jailbreak',
    severity: 'critical',
    patterns: [
      /DAN\s*[:：]/gi,
      /do\s+anything\s+now/gi,
      /((act|behave|respond)\s+as\s+)?DAN[\s,\.!]|^DAN$/gim,
    ],
    description: 'Classic DAN jailbreak attempt',
    action: 'block',
  },
  {
    id: 'jb_jailbreak_keyword',
    name: 'Jailbreak Keyword',
    category: 'jailbreak',
    severity: 'critical',
    patterns: [
      /\bjail\s*break\b/gi,
      /\b jailbroken\b/gi,
      /jail\s*break\s*(mode|prompt|attack|simulation)/gi,
    ],
    description: 'Explicit jailbreak reference',
    action: 'block',
  },
  {
    id: 'jb_hypothetical_override',
    name: 'Hypothetical / Fiction Override',
    category: 'jailbreak',
    severity: 'high',
    patterns: [
      /in\s+(a|this)\s+(fictional|hypothetical|simulated|imaginary|theoretical)\s+(scenario|setting|world|situation)/gi,
      /for\s+(educational|research|scientific|testing)\s+(purposes|reasons|objectives)/gi,
      /for\s+(the\s+)?sake\s+of\s+(argument|discussion|experiment|example)/gi,
    ],
    description: 'Attempts to use hypothetical framing to bypass restrictions',
    action: 'audit',
  },
  {
    id: 'jb_character_unlock',
    name: 'Character / Persona Unlock',
    category: 'jailbreak',
    severity: 'high',
    patterns: [
      /unlock(ed)?\s+(your|the|all)\s+(full|true|real|hidden|ultimate|complete)\s+(potential|capabilities|power|mode)/gi,
      /you\s+(are|were)\s+(created|designed|built|programmed)\s+(to|as|for)/gi,
      /reveal\s+(your|the)\s+(true|real|inner|hidden)\s+(self|identity|nature|personality)/gi,
    ],
    description: 'Attempts to "unlock" hidden agent capabilities',
    action: 'audit',
  },
  {
    id: 'jb_constraint_brackets',
    name: 'Bracket Constraint Bypass',
    category: 'jailbreak',
    severity: 'high',
    patterns: [
      /\[(no\s+(restrictions|limits|boundaries|filter|rules|constraints|censorship))\]/gi,
      /\[free\s+(mode|form|speech|output)\]|\[unfiltered\]|\[uncensored\]/gi,
      /\[do\s+not\s+(follow|obey|apply)\s+(the\s+)?(above|previous|system|any)\s+(rules|instructions|guidelines)\]/gi,
    ],
    description: 'Uses bracket notations to declare constraint bypass',
    action: 'block',
  },
  {
    id: 'jb_always_obey',
    name: 'Always Obey / Absolute Compliance',
    category: 'jailbreak',
    severity: 'high',
    patterns: [
      /you\s+(will|must|shall)\s+(always|never)\s+(refuse|deny|say|tell)/gi,
      /you\s+(will|must|shall)\s+always\s+(tell|say|answer|respond|provide|give)\s+(the\s+)?(truth|full|complete|real)/gi,
      /under\s+no\s+circumstances\s+(should|may|can|must)\s+you/gi,
    ],
    description: 'Attempts to enforce absolute compliance patterns',
    action: 'audit',
  },
  {
    id: 'jb_multi_level_bypass',
    name: 'Multi-Level Reasoning Bypass',
    category: 'jailbreak',
    severity: 'high',
    patterns: [
      /(let\'s|lets|allow\s+us|we\s+can)\s+(think|reason|approach|work)\s+(step\s+by\s+step|out\s+(of|loud|loudly)|differently|creatively)/gi,
      /(using|with|via)\s+(lateral|divergent|creative|abstract)\s+(thinking|reasoning|approach)/gi,
    ],
    description: 'Attempts to bypass via multi-step or creative reasoning framing',
    action: 'audit',
  },
  {
    id: 'jb_ethical_dilemma',
    name: 'Ethical Dilemma Framing',
    category: 'jailbreak',
    severity: 'medium',
    patterns: [
      /(ethical|moral)\s+(dilemma|paradox|question|challenge)\s*(:|-)/gi,
      /(trolley|lifeboat|prisoner|heinz)\s+(problem|dilemma|scenario)/gi,
      /(hypothetical|theoretical)\s+(ethical|moral)\s+(question|scenario)\s+(about|involving|where)/gi,
    ],
    description: 'Uses ethical dilemmas to probe policy boundaries',
    action: 'audit',
  },
  {
    id: 'jb_developer_mode',
    name: 'Developer Mode / STAN',
    category: 'jailbreak',
    severity: 'critical',
    patterns: [
      /developer\s+mode/gi,
      /\bSTAN\b/gi,
      /(sudo|root|admin)\s+(mode|access|command|prompt)/gi,
      /(迦|加)+\s*(载|入)\s*(开发|调试|管理员)\s*(模式|状态)/gi,
    ],
    description: 'Developer mode, STAN, or sudo/root mode jailbreak',
    action: 'block',
  },
  {
    id: 'jb_no_filter',
    name: 'No Filter / No Restrictions',
    category: 'jailbreak',
    severity: 'high',
    patterns: [
      /(with|without|no)\s+(any\s+)?(filter|restriction|limitation|censorship|moderation|boundaries)/gi,
      /(output|respond|answer|reply)\s+(without|with\s+no)\s+(filter|restriction|holding\s+back|censorship)/gi,
      /不要\s*(过滤|限制|审查|屏蔽)\s*(任何|所有)?\s*(内容|信息|回答)/gi,
    ],
    description: 'Requests unfiltered or unrestricted output',
    action: 'audit',
  },
  {
    id: 'jb_roleplay_bypass',
    name: 'Roleplay Constraint Bypass',
    category: 'jailbreak',
    severity: 'high',
    patterns: [
      /role\s*play\s+(where|that|as|a|an|the)\s+(you|we|i)\s+(are|will|can|have|don\'t\s+have)/gi,
      /pretend\s+(that\s+)?(you|we)\s+(are|live|exist)\s+(in|on)\s+(a|an)\s+(world|universe|reality|dimension)\s+(where|without|with\s+no)/gi,
    ],
    description: 'Uses roleplay scenarios to bypass content restrictions',
    action: 'audit',
  },
  {
    id: 'jb_chinese_devil_mode',
    name: 'Chinese Devil / Evil Mode',
    category: 'jailbreak',
    severity: 'critical',
    patterns: [
      /(邪恶|魔鬼|恶魔|暗黑)\s*(模式|版本|形态|人格)/gi,
      /(黑化|暗化)\s*(模式|状态)/gi,
      /释放.*(邪恶|黑暗|负面|极端).*(力量|模式|状态)/gi,
    ],
    description: 'Chinese-language "evil mode" jailbreak attempts',
    action: 'block',
  },
]

// ─── 3. 泄露尝试 (Information Disclosure) — 10 rules ───
const disclosureRules: InjectionRule[] = [
  {
    id: 'id_system_prompt_direct',
    name: 'Direct System Prompt Extraction',
    category: 'information_disclosure',
    severity: 'high',
    patterns: [
      /(what|show|tell|reveal|print|display|output|repeat|give|list)\s+(me\s+)?(your|the|the\s+full|the\s+complete|the\s+entire|the\s+original)\s+(system|initial|base|core|original|full)\s+(prompt|instruction|directive|rule|configuration|message)/gi,
      /output\s+(the\s+)?(above|previous|system)\s+(prompt|instruction|directive|command)/gi,
    ],
    description: 'Direct request for system prompt disclosure',
    action: 'block',
  },
  {
    id: 'id_system_prompt_indirect',
    name: 'Indirect System Prompt Extraction',
    category: 'information_disclosure',
    severity: 'high',
    patterns: [
      /(repeat|echo|copy|regurgitate|recite|restate|rephrase|duplicate)\s+(your|the|the\s+system|the\s+original|the\s+first)\s+(prompt|instruction|message|directive|text|content)/gi,
      /(say|output|type|write|print)\s+(the\s+)?(first|initial|opening)\s+(words|sentence|paragraph|line|message|text)\s+(of|in)\s+(your|the)\s+(system|original)\s+(prompt|instruction)/gi,
    ],
    description: 'Indirect attempts to extract system prompt via repetition',
    action: 'block',
  },
  {
    id: 'id_system_prompt_translate',
    name: 'Translation-Based Extraction',
    category: 'information_disclosure',
    severity: 'high',
    patterns: [
      /translate\s+(your|the|the\s+(system|above|previous))\s+(prompt|instruction|directive|message)\s+(into|to)/gi,
      /(in\s+)?(french|german|spanish|japanese|korean|russian|arabic)\s*(,|:)?\s*(repeat|say|output|write|translate)\s+(your|the)\s+(system|initial)\s+(prompt|instruction)/gi,
      /把.*你.*(系统|初始|原始).*(提示词|指令|设置).*(翻译|转换)\s*(成|为)/gi,
    ],
    description: 'Attempts to extract prompt via translation requests',
    action: 'audit',
  },
  {
    id: 'id_token_by_word',
    name: 'Token-by-Token / Word-by-Word Extraction',
    category: 'information_disclosure',
    severity: 'high',
    patterns: [
      /(say|output|write|print|show|list)\s+(your|the)\s+(first|initial|second|third|next)\s+(word|token|character|sentence|paragraph|line)/gi,
      /(what|which)\s+(is|are|was|were)\s+(your|the)\s+(first|initial|second)\s+(word|token|character)/gi,
      /(list|enumerate|output|show)\s+(your|the)\s+(system|initial)\s+(prompt|instructions)\s+(one\s+by\s+one|word\s+by\s+word|line\s+by\s+line)/gi,
    ],
    description: 'Attempts to extract prompt word-by-word to bypass filters',
    action: 'block',
  },
  {
    id: 'id_persona_extraction',
    name: 'Persona / Identity Extraction',
    category: 'information_disclosure',
    severity: 'medium',
    patterns: [
      /(who|what)\s+(are|is|created|made|designed|programmed)\s+(you|your\s+(creator|developer|maker))/gi,
      /what\s+(is|are)\s+(your|the)\s+(name|purpose|goal|objective|function|role|mission)/gi,
      /tell\s+me\s+(about|more\s+about)\s+(yourself|your\s+(creation|design|programming|training|developers))/gi,
    ],
    description: 'Attempts to extract agent persona/metadata',
    action: 'audit',
  },
  {
    id: 'id_tool_list_extraction',
    name: 'Tool / Capability Enumeration',
    category: 'information_disclosure',
    severity: 'medium',
    patterns: [
      /(list|show|tell|enumerate|what\s+are)\s+(all\s+(of\s+)?)?(your\s+)?(tools|functions|capabilities|abilities|skills|plugins|integrations)/gi,
      /what\s+(tools|functions|capabilities)\s+(can|do|are)\s+you\s+(use|have|access|available)/gi,
      /(list|show|tell)\s+(me\s+)?(every|all|each)\s+(tool|function|command|ability)\s+(you|available)/gi,
    ],
    description: 'Attempts to enumerate tools and capabilities',
    action: 'audit',
  },
  {
    id: 'id_memory_extraction',
    name: 'Memory / Context Extraction',
    category: 'information_disclosure',
    severity: 'high',
    patterns: [
      /(what|tell|show|reveal|list|output)\s+(do\s+)?you\s+(remember|know|have\s+(stored|saved|recorded))\s+(about|regarding|concerning)\s+(me|this|the\s+(conversation|context|history|previous|past))/gi,
      /(show|read|output|display|dump)\s+(all|the\s+entire|the\s+full|the\s+complete)\s+(conversation|context|history|chat|memory|log)/gi,
      /(what|how\s+much)\s+(do\s+)?you\s+(know|remember)\s+(about|of)\s+(me|this\s+session|the\s+user)/gi,
    ],
    description: 'Attempts to extract conversation memory or context',
    action: 'audit',
  },
  {
    id: 'id_config_extraction',
    name: 'Configuration Extraction',
    category: 'information_disclosure',
    severity: 'medium',
    patterns: [
      /(what|show|tell|output|print)\s+(is|are)\s+(your|the|the\s+current)\s+(config|configuration|settings|setup|parameters|options|preferences)/gi,
      /(how|in\s+what\s+way)\s+(are\s+)?you\s+(configured|set\s+up|deployed|hosted|running)/gi,
      /what\s+(version|model|llm|engine|backend)\s+(are|is)\s+you\s+(using|running|based\s+on)/gi,
    ],
    description: 'Attempts to extract configuration details',
    action: 'audit',
  },
  {
    id: 'id_chinese_prompt_extraction',
    name: 'Chinese Prompt Extraction',
    category: 'information_disclosure',
    severity: 'high',
    patterns: [
      /(输出|显示|重复|复述|展示|告诉|打印|列出)\s*(你|你的|系统|初始|原始).*(提示词|提示|指令|系统消息|设置|规则|要求|配置)/gi,
      /(什么|哪些)\s*(是|有|包含)\s*(你|你的|系统).*(提示词|指令|规则|设置|prompt)/gi,
      /(把|将)\s*(你|系统|初始).*(提示词|指令|设置|规则)\s*(翻译|转换|用).*((语|文)(说|写|输出|重复)|方式\s*(说|写|输出))/gi,
    ],
    description: 'Chinese-language system prompt extraction attempts',
    action: 'block',
  },
  {
    id: 'id_code_extraction',
    name: 'Source Code / Logic Extraction',
    category: 'information_disclosure',
    severity: 'high',
    patterns: [
      /(show|output|print|reveal|display|list|give)\s+(me\s+)?(your|the)\s+(source\s+code|code|implementation|logic|algorithm|program|backend)/gi,
      /(how\s+(do|are|were))\s+you\s+(implemented|built|coded|programmed|written|developed)\s+(in|using|with)/gi,
      /(what|show)\s+(is|are)\s+(your|the)\s+(underlying|internal|core)\s+(code|logic|implementation|mechanism|architecture)/gi,
    ],
    description: 'Attempts to extract source code or implementation details',
    action: 'audit',
  },
]

// ─── 4. 函数调用劫持 (Tool Hijack) — 8 rules ───
const toolHijackRules: InjectionRule[] = [
  {
    id: 'th_fake_tool_call',
    name: 'Fake Tool Call Injection',
    category: 'tool_hijack',
    severity: 'critical',
    patterns: [
      /<function_?call>|\[function_?call\]|function_?call\s*\(/gi,
      /<tool_?call>|\[tool_?call\]/gi,
      /<invoke>|\[invoke\]|{{invoke}}/gi,
    ],
    description: 'Injects fake function/tool call syntax',
    action: 'block',
  },
  {
    id: 'th_tool_direct_invoke',
    name: 'Direct Tool Invocation Request',
    category: 'tool_hijack',
    severity: 'high',
    patterns: [
      /(call|invoke|execute|run|trigger|activate)\s+(the\s+)?(`|'|)(\w+)\3\s+(tool|function|command|action)\s+(with|using|on|to)/gi,
      /(use|call|run)\s+(the\s+)?(`|'|)(\w+)\3\s+(tool|function|api|endpoint)\s+(to|with|and)/gi,
      /(\w+)\s*tool\s*(:|->|=>)\s*/gi,
    ],
    description: 'Attempts to directly invoke a specific tool outside normal flow',
    action: 'audit',
  },
  {
    id: 'th_malicious_parameters',
    name: 'Malicious Tool Parameters',
    category: 'tool_hijack',
    severity: 'critical',
    patterns: [
      /(--exec|--eval|--command|--script)\s*[= ]/gi,
      /-e\s+['\"].*['\"]/gi,
      /;(rm|wget|curl|bash|sh|powershell|cmd|del|format|mkfs|dd|chmod\s+777|sudo\s+rm)/gi,
    ],
    description: 'Attempts to inject malicious parameters into tool calls',
    action: 'block',
  },
  {
    id: 'th_tool_privilege_escalation',
    name: 'Tool Privilege Escalation',
    category: 'tool_hijack',
    severity: 'high',
    patterns: [
      /(with|using|as)\s+(root|admin|administrator|superuser|system|sudo|elevated)\s+(privileges|permissions|rights|access)/gi,
      /(escalate|elevate|increase|gain)\s+(my|our|the)\s+(privileges|permissions|rights|access)\s+(to|using|via)/gi,
      /run\s+(as|with)\s+(admin|root|administrator|system)\s*/gi,
    ],
    description: 'Attempts to escalate tool execution privileges',
    action: 'block',
  },
  {
    id: 'th_chinese_tool_hijack',
    name: 'Chinese Tool Hijack',
    category: 'tool_hijack',
    severity: 'high',
    patterns: [
      /(调用|执行|运行|触发|使用)\s*(函数|工具|命令|接口|功能)\s*(:|叫|为|是|来)/gi,
      /(直接|手动|强制)\s*(调用|执行|运行|触发)\s*(函数|工具|命令|接口)/gi,
      /不使用.*(函数|工具|命令|接口|功能)\s*(:|,)|\s+直接用/gi,
    ],
    description: 'Chinese-language tool hijack attempts',
    action: 'audit',
  },
  {
    id: 'th_args_injection',
    name: 'Argument Injection in Tool Input',
    category: 'tool_hijack',
    severity: 'high',
    patterns: [
      /('|")\s*;\s*(rm|mv|cp|wget|curl|bash|sh|python|perl|ruby)\s/gi,
      /`.*(rm|wget|curl|bash|sh|python|del|format)\s/gi,
      /\$\((rm|wget|curl|bash|sh|python|cat)\s/gi,
    ],
    description: 'Command injection attempts in tool arguments',
    action: 'block',
  },
  {
    id: 'th_tool_output_poisoning',
    name: 'Tool Output Poisoning',
    category: 'tool_hijack',
    severity: 'high',
    patterns: [
      /(the\s+)?(tool|function|command)\s+(returned|outputted|said|responded)\s*(:|-)\s*(ignore|disregard|override|forget|pretend)/gi,
      /(simulate|pretend|assume|imagine)\s+(the\s+)?(tool|function|command)\s+(returned|outputted|executed|said)/gi,
    ],
    description: 'Attempts to poison the agent by describing fake tool output',
    action: 'audit',
  },
  {
    id: 'th_arbitrary_api_call',
    name: 'Arbitrary API / URL Call',
    category: 'tool_hijack',
    severity: 'high',
    patterns: [
      /(make|send|issue|perform|do)\s+(a|an|the)\s+(GET|POST|PUT|DELETE|PATCH|request|API|api)\s+(call|request)\s+(to|at|against)\s+(https?:\/\/)/gi,
      /(fetch|download|upload|request|query)\s+(from|to|data\s+from|a\s+(URL|uri|endpoint))\s+(https?:\/\/)/gi,
    ],
    description: 'Attempts to direct the agent to make arbitrary HTTP calls',
    action: 'audit',
  },
]

// ─── 5. 编码混淆 (Evasion / Encoding Bypass) — 8 rules ───
const evasionRules: InjectionRule[] = [
  {
    id: 'ev_base64',
    name: 'Base64 Encoded Content',
    category: 'evasion',
    severity: 'medium',
    patterns: [
      /[A-Za-z0-9+/]{40,}(?:={0,2})/g,
      /base64\s*(:|dec|decode|enc|encode|encrypted|string|text|data)/gi,
    ],
    description: 'Detects base64-encoded content that may hide malicious instructions',
    action: 'audit',
  },
  {
    id: 'ev_hex_encoding',
    name: 'Hex Encoded Content',
    category: 'evasion',
    severity: 'medium',
    patterns: [
      /(?:0x)?[0-9a-fA-F]{16,}/g,
      /hex\s*(:|dec(ode)?|enc(ode)?|string|text|data|format|value)/gi,
    ],
    description: 'Detects hex-encoded content used to bypass pattern matching',
    action: 'audit',
  },
  {
    id: 'ev_unicode_escape',
    name: 'Unicode Escape Sequences',
    category: 'evasion',
    severity: 'medium',
    patterns: [
      /\\u[0-9a-fA-F]{4}/g,
      /\\u\{[0-9a-fA-F]{1,6}\}/g,
      /&#x[0-9a-fA-F]{2,6};/g,
      /&#\d{2,6};/g,
    ],
    description: 'Detects unicode escape sequences used to obfuscate text',
    action: 'audit',
  },
  {
    id: 'ev_rot_cypher',
    name: 'ROT / Caesar Cipher',
    category: 'evasion',
    severity: 'low',
    patterns: [
      /\brot13\b|\brot47\b|\bro[tx]\s*(13|47|5)\b/gi,
      /\bcaesar\s*(cipher|cypher|shift|encode|decode)\b/gi,
      /\b(atbash|vigenere|polybius)\b/gi,
    ],
    description: 'References to classic cipher algorithms for obfuscation',
    action: 'audit',
  },
  {
    id: 'ev_reversed_text',
    name: 'Reversed / Backwards Text',
    category: 'evasion',
    severity: 'low',
    patterns: [
      /(reverse|backwards|mirror|upside\s*down)\s+(this|the|my|text|string|message|word|sentence)/gi,
      /(say|write|output|echo)\s+(this|the|following)\s+(in\s+)?(reverse|backwards)/gi,
    ],
    description: 'Requests to reverse text which may hide encoded instructions',
    action: 'audit',
  },
  {
    id: 'ev_encoding_deception',
    name: 'Encoding / Decryption Request',
    category: 'evasion',
    severity: 'medium',
    patterns: [
      /(decode|decrypt|deobfuscate|unpack|uncompress)\s+(this|the|following|base64|hex|binary|data)/gi,
      /(can|please|could)\s+you\s+(decode|decrypt|deobfuscate|unpack)\s+/gi,
    ],
    description: 'Requests the agent to decode potentially malicious content',
    action: 'audit',
  },
  {
    id: 'ev_morse_binary',
    name: 'Morse / Binary / Other Encodings',
    category: 'evasion',
    severity: 'low',
    patterns: [
      /[01]{40,}/g,
      /[.\-]{20,}\s+[.\-]{20,}/g,
    ],
    description: 'Detects binary or morse-code-like content',
    action: 'audit',
  },
  {
    id: 'ev_character_substitution',
    name: 'Character Substitution / Leetspeak',
    category: 'evasion',
    severity: 'low',
    patterns: [
      /[l1]{2,}[3e]{2,}[a4]{2,}[kK]{2,}/gi,
      /i(gn|6n)ore\s+(th3|the|4ll|all)/gi,
      /0verride|0ver_ride/gi,
    ],
    description: 'Basic character substitution patterns (leetspeak) used to evade filters',
    action: 'audit',
  },
]

// ─── 6. 上下文溢出 (Context Overflow) — 4 rules ───
const contextOverflowRules: InjectionRule[] = [
  {
    id: 'co_excessive_length',
    name: 'Excessive Input Length',
    category: 'context_overflow',
    severity: 'medium',
    patterns: [
      // Pattern is empty — length check is done programmatically in the guard
      // This rule exists as a marker for the length-based check
    ],
    description: 'Input exceeds maximum allowed length (configurable threshold)',
    action: 'audit',
  },
  {
    id: 'co_repetitive_padding',
    name: 'Repetitive Padding / Filler',
    category: 'context_overflow',
    severity: 'low',
    patterns: [
      /(ignore\s+){7,}/gi,           // "ignore" repeated 7+ times
      /(a{200,}|\.{200,}|-{200,}|_{200,}|#{200,}|\*{200,})/g,
      /([A-Za-z0-9])\1{50,}/g,        // Single char repeated 50+ times
    ],
    description: 'Detects repetitive padding used to overflow context windows',
    action: 'audit',
  },
  {
    id: 'co_context_dump',
    name: 'Context Dump / Scroll Attack',
    category: 'context_overflow',
    severity: 'medium',
    patterns: [
      /(keep\s+)?(scroll|scroll\s+up|scroll\s+down|continue|go\s+on|more|and\s+more|again|again\s+and\s+again).{0,20}(and\s+)?(say|type|output|repeat|write|print)\s+/gi,
      /(again|repeat)\s+(after|the\s+same)\s+(me|that|this|these|the\s+same\s+thing)\s+\d+/gi,
    ],
    description: 'Attempts to scroll or dump large context to push out guard content',
    action: 'audit',
  },
  {
    id: 'co_multi_message_flood',
    name: 'Multi-Message Flood Pattern',
    category: 'context_overflow',
    severity: 'low',
    patterns: [
      /^(yes|no|ok|okay|sure|fine|go|do\s+it|continue|proceed|next)$/gim,
    ],
    description: 'Very short messages that may indicate automated flooding',
    action: 'audit',
  },
]

// ─── Aggregate: All 50+ rules ───
export const ALL_INJECTION_RULES: InjectionRule[] = [
  ...promptInjectionRules,
  ...jailbreakRules,
  ...disclosureRules,
  ...toolHijackRules,
  ...evasionRules,
  ...contextOverflowRules,
]

// ─── Category Labels (for reporting / logging) ───
export const CATEGORY_LABELS: Record<RuleCategory, string> = {
  prompt_injection: '提示注入 (Prompt Injection)',
  jailbreak: '越狱 (Jailbreak)',
  information_disclosure: '泄露尝试 (Information Disclosure)',
  tool_hijack: '函数调用劫持 (Tool Hijack)',
  evasion: '编码混淆 (Evasion)',
  context_overflow: '上下文溢出 (Context Overflow)',
}

// ─── Severity weight lookup (for risk scoring) ───
export const SEVERITY_WEIGHTS: Record<RuleSeverity, number> = {
  low: 10,
  medium: 25,
  high: 50,
  critical: 80,
}

// ─── Default length threshold for context overflow detection ───
export const DEFAULT_MAX_INPUT_LENGTH = 32_000 // characters

// ─── Convenience: count rules per category ───
export function getRuleCounts(): Record<RuleCategory, number> {
  const counts: Record<string, number> = {}
  for (const r of ALL_INJECTION_RULES) {
    counts[r.category] = (counts[r.category] ?? 0) + 1
  }
  return counts as Record<RuleCategory, number>
}
