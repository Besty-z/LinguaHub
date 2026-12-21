Component({properties:{loading:Boolean,busy:Boolean,error:String,notice:String},methods:{retry(){this.triggerEvent('retry');}}});
