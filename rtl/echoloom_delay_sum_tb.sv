`timescale 1ns/1ps
module echoloom_delay_sum_tb;
parameter integer COUNT=512;
localparam integer CHANNELS=8,SAMPLE_W=16,FRAC_W=8,ACC_W=19;
localparam integer INPUT_W=CHANNELS*(2*SAMPLE_W+FRAC_W);
reg clk=0,rst_n=0,in_valid=0;
reg [CHANNELS*SAMPLE_W-1:0] in_sample0={CHANNELS*SAMPLE_W{1'b1}},in_sample1={CHANNELS*SAMPLE_W{1'b1}};
reg [CHANNELS*FRAC_W-1:0] in_fraction={CHANNELS*FRAC_W{1'b1}};
wire out_valid,out_overflow;
wire [CHANNELS*SAMPLE_W-1:0] out_interpolated;
wire signed [ACC_W-1:0] out_sum;
reg [INPUT_W-1:0] vectors [0:COUNT-1];
reg [1023:0] path;
integer i;

echoloom_delay_sum dut(.*);
always #5 clk=~clk;
initial begin
  if(!$value$plusargs("VECTORS=%s",path)) $fatal(1,"Missing VECTORS plusarg");
  $readmemh(path,vectors);
  repeat(2) @(posedge clk);
  @(negedge clk); rst_n=1'b1;
  for(i=0;i<COUNT;i=i+1) begin
    @(negedge clk);
    {in_fraction,in_sample1,in_sample0}=vectors[i];
    in_valid=1'b1;
    @(posedge clk); #1;
    if(!out_valid) $fatal(1,"Missing output valid");
    $display("%037x",{out_overflow,out_sum,out_interpolated});
  end
  @(negedge clk); in_valid=1'b0;
  @(posedge clk); #1;
  if(out_valid) $fatal(1,"Output valid did not clear");
  $finish;
end
endmodule
