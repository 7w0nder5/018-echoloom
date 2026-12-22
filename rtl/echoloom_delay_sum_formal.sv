`default_nettype none
module echoloom_delay_sum_formal(
  input wire clk,
  input wire in_valid,
  input wire [7:0] in_sample0,
  input wire [7:0] in_sample1,
  input wire [3:0] in_fraction,
  output wire mismatch
);
localparam integer CHANNELS=2,SAMPLE_W=4,FRAC_W=2,ACC_W=4;
reg rst_n=1'b0;
wire out_valid,out_overflow;
wire [7:0] out_interpolated;
wire signed [3:0] out_sum;
echoloom_delay_sum #(.CHANNELS(CHANNELS),.SAMPLE_W(SAMPLE_W),.FRAC_W(FRAC_W),.ACC_W(ACC_W)) dut(.*);

function automatic signed [3:0] reference_lane;
  input signed [3:0] a;
  input signed [3:0] b;
  input [1:0] fraction;
  reg signed [4:0] difference;
  reg signed [2:0] fraction_signed;
  reg signed [7:0] base;
  reg signed [7:0] adjustment;
  reg signed [7:0] numerator;
  reg signed [7:0] magnitude;
  begin
    difference=b-a;
    fraction_signed={1'b0,fraction};
    base=a;
    base=base<<<2;
    adjustment=difference*fraction_signed;
    numerator=base+adjustment;
    if(numerator<0) begin
      magnitude=-numerator;
      reference_lane=-((magnitude+2)>>>2);
    end else reference_lane=(numerator+2)>>>2;
  end
endfunction

reg expected_valid=1'b0;
reg [7:0] expected_interpolated=0;
reg signed [3:0] expected_sum=0;
reg expected_overflow=1'b0;
reg signed [3:0] lane0,lane1;
reg signed [4:0] raw_sum;
always @(posedge clk) begin
  rst_n<=1'b1;
  if(!rst_n) begin
    expected_valid<=1'b0;
    expected_interpolated<=0;
    expected_sum<=0;
    expected_overflow<=1'b0;
  end else begin
    expected_valid<=in_valid;
    if(in_valid) begin
      lane0=reference_lane($signed(in_sample0[3:0]),$signed(in_sample1[3:0]),in_fraction[1:0]);
      lane1=reference_lane($signed(in_sample0[7:4]),$signed(in_sample1[7:4]),in_fraction[3:2]);
      expected_interpolated<={lane1,lane0};
      raw_sum={{1{lane0[3]}},lane0}+{{1{lane1[3]}},lane1};
      if(raw_sum>7) begin expected_sum<=7; expected_overflow<=1'b1; end
      else if(raw_sum<-8) begin expected_sum<=-8; expected_overflow<=1'b1; end
      else begin expected_sum<=raw_sum[3:0]; expected_overflow<=1'b0; end
    end else begin
      expected_interpolated<=0;
      expected_sum<=0;
      expected_overflow<=1'b0;
    end
  end
end
assign mismatch=rst_n && ((out_valid!=expected_valid) ||
  (out_interpolated!=expected_interpolated) || (out_sum!=expected_sum) ||
  (out_overflow!=expected_overflow));
endmodule
`default_nettype wire
