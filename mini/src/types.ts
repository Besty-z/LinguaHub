export interface Option{key:string;text:string}
export interface Segment{position:number;start_ms:number;end_ms:number;text:string}
export interface Question{question_no:string;exam_track:string;skill_type:string;content_type:string;prompt:string;passage:string|null;options:Option[];score_value:number;audio_url:string|null;segments:Segment[];guiding_points:string[]}
export interface PracticeResult{attempt_no:string;question_no:string;status:string;is_correct:boolean|null;score:number|null;score_value:number;answer_key:string|null;explanation:string|null;message:string}
export interface Word{vocabulary_no:string;lemma:string;phonetic:string|null;part_of_speech:string|null;definitions:string[];examples:string[];source:string;saved:boolean;status:string|null;statusLabel?:string;posLabel?:string}
export interface Resource{resource_no:string;title:string;summary:string;source_name:string;source_url:string|null;exam_tracks:string[];skill_types:string[];level_range:string|null;format:string;access_method:string;permission_status:string;permission_note:string|null;question_count:number;questions?:Question[];examLabel?:string;skillLabel?:string;permissionLabel?:string}
